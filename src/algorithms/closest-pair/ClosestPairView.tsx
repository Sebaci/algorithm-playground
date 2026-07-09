import { useEffect, useState } from 'react';
import type { AlgorithmViewProps } from '../../types';
import {
  PLANE_H,
  PLANE_W,
  fmt,
  pointById,
  samePair,
  type CallNode,
  type ClosestPairState,
  type PairInfo,
  type Pt,
} from './trace';

const P = (id: number) => `P${id}`;
const pairLabel = (p: PairInfo) => `${P(p.a)}–${P(p.b)}`;

type Dir = 'L' | 'R';

/** Walk `path` from the root, stopping where it no longer fits the tree. */
function resolveFocus(root: CallNode, path: readonly Dir[]): { node: CallNode; path: Dir[] } {
  let node = root;
  const valid: Dir[] = [];
  for (const dir of path) {
    const next = dir === 'L' ? node.left : node.right;
    if (!next) break;
    node = next;
    valid.push(dir);
  }
  return { node, path: valid };
}

function rangeLabel(node: CallNode): string {
  const first = node.ids[0];
  const last = node.ids[node.ids.length - 1];
  return first !== undefined && last !== undefined ? `${P(first)}–${P(last)}` : '—';
}

function sourceText(source: CallNode['source']): string {
  switch (source) {
    case 'strip':
      return 'found in the strip — it straddles this call’s line';
    case 'left':
      return 'inherited from the left half; the strip found nothing better';
    case 'right':
      return 'inherited from the right half; the strip found nothing better';
    case 'base':
      return 'brute force';
  }
}

function PairLine({ points, pair, cls }: { points: Pt[]; pair: PairInfo; cls: string }) {
  const a = pointById(points, pair.a);
  const b = pointById(points, pair.b);
  return (
    <g className={`pair ${cls}`}>
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
      <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 7} textAnchor="middle">
        {fmt(pair.d)}
      </text>
    </g>
  );
}

export function ClosestPairView({ step }: AlgorithmViewProps<ClosestPairState>) {
  const s = step.state;
  const [rawPath, setRawPath] = useState<Dir[]>([]);
  // A "New example" produces a fresh tree — any exploration path is stale then.
  useEffect(() => setRawPath([]), [s.tree]);
  const { node: focus, path } = resolveFocus(s.tree, rawPath);
  const exploring = path.length > 0;

  const memberSet = exploring ? new Set(focus.ids) : null;
  const sideMidX = exploring ? focus.midX : s.midX;
  const activeAnchor = exploring ? null : s.active;
  const lastComparison =
    !exploring && s.phase === 'strip-compare'
      ? (s.comparisons[s.comparisons.length - 1] ?? null)
      : null;

  const pointClass = (p: Pt): string => {
    const classes = ['pt'];
    if (sideMidX !== null) classes.push(p.x < sideMidX ? 'left' : 'right');
    if (memberSet && !memberSet.has(p.id)) classes.push('dim');
    if (p.id === activeAnchor) classes.push('active');
    if (!exploring && p.id === s.target && s.targetTooFar) classes.push('too-far');
    return classes.join(' ');
  };

  // Ancestors of the focused node, for the breadcrumb (root included).
  const crumbs: { label: string; path: Dir[] }[] = [];
  {
    let node = s.tree;
    crumbs.push({ label: rangeLabel(node), path: [] });
    for (let i = 0; i < path.length; i++) {
      const dir = path[i];
      const next = dir === 'L' ? node.left : node.right;
      if (!next || dir === undefined) break;
      node = next;
      crumbs.push({ label: rangeLabel(node), path: path.slice(0, i + 1) });
    }
  }

  const anchorPt = activeAnchor !== null ? pointById(s.points, activeAnchor) : null;

  return (
    <div className="cp-view">
      <div className="panel viz-panel">
        <p className="formula">
          answer = min(δL, δR, best straddling pair in the 2δ-strip)
          <span className="muted"> — strip scanned in y order, ≤ 7 checks per point</span>
        </p>
        {exploring && (
          <div className="explore-banner">
            <span>
              🔍 Exploring the sub-call on <strong>{rangeLabel(focus)}</strong> ({focus.ids.length}{' '}
              points) — shown solved. The player keeps animating the top-level call.
            </span>
            <button onClick={() => setRawPath([])}>⬆ Back to top</button>
          </div>
        )}
        <svg
          className="cp-plane"
          viewBox={`0 0 ${PLANE_W} ${PLANE_H}`}
          role="img"
          aria-label="Points on a plane"
        >
          {!exploring && s.midX !== null && (
            <>
              <rect className="half left" x={0} y={0} width={s.midX} height={PLANE_H} />
              <rect
                className="half right"
                x={s.midX}
                y={0}
                width={PLANE_W - s.midX}
                height={PLANE_H}
              />
            </>
          )}
          {!exploring && s.strip !== null && s.delta !== null && s.midX !== null && (
            <rect
              className="strip-band"
              x={s.midX - s.delta}
              y={0}
              width={2 * s.delta}
              height={PLANE_H}
            />
          )}
          {!exploring && anchorPt !== null && s.delta !== null && s.midX !== null && (
            <rect
              className="scan-window"
              x={s.midX - s.delta}
              y={anchorPt.y}
              width={2 * s.delta}
              height={Math.min(s.delta, PLANE_H - anchorPt.y)}
            />
          )}
          {!exploring && s.midX !== null && (
            <line className="divide-line" x1={s.midX} y1={0} x2={s.midX} y2={PLANE_H} />
          )}

          {exploring && !focus.base && focus.midX !== null && (
            <>
              {focus.delta !== null && (
                <rect
                  className="strip-band faded"
                  x={focus.midX - focus.delta}
                  y={0}
                  width={2 * focus.delta}
                  height={PLANE_H}
                />
              )}
              <line className="divide-line" x1={focus.midX} y1={0} x2={focus.midX} y2={PLANE_H} />
            </>
          )}

          {/* Pair lines: halves' results faded, current best prominent. */}
          {!exploring && (
            <>
              {s.leftPair && !samePair(s.leftPair, s.best) && (
                <PairLine points={s.points} pair={s.leftPair} cls="left-pair faded" />
              )}
              {s.rightPair && !samePair(s.rightPair, s.best) && (
                <PairLine points={s.points} pair={s.rightPair} cls="right-pair faded" />
              )}
              {s.best && (
                <PairLine
                  points={s.points}
                  pair={s.best}
                  cls={s.phase === 'done' ? 'best final' : 'best'}
                />
              )}
              {lastComparison && !lastComparison.improved && (
                <PairLine
                  points={s.points}
                  pair={{ a: lastComparison.a, b: lastComparison.b, d: lastComparison.d }}
                  cls="comparing"
                />
              )}
            </>
          )}
          {exploring && (
            <>
              {focus.base &&
                focus.ids.flatMap((a, i) =>
                  focus.ids.slice(i + 1).map((b) => {
                    const pa = pointById(s.points, a);
                    const pb = pointById(s.points, b);
                    const pair = { a, b, d: Math.hypot(pa.x - pb.x, pa.y - pb.y) };
                    return samePair(pair, focus.best) ? null : (
                      <PairLine key={`${a}-${b}`} points={s.points} pair={pair} cls="brute faded" />
                    );
                  }),
                )}
              {focus.left && !samePair(focus.left.best, focus.best) && (
                <PairLine points={s.points} pair={focus.left.best} cls="left-pair faded" />
              )}
              {focus.right && !samePair(focus.right.best, focus.best) && (
                <PairLine points={s.points} pair={focus.right.best} cls="right-pair faded" />
              )}
              <PairLine points={s.points} pair={focus.best} cls="best final" />
            </>
          )}

          {s.points.map((p) => (
            <g key={p.id} className={pointClass(p)}>
              <circle cx={p.x} cy={p.y} r={6.5} />
              {s.labeled && (
                <text className="pt-label" x={p.x} y={p.y - 11} textAnchor="middle">
                  {P(p.id)}
                </text>
              )}
            </g>
          ))}
        </svg>
        <div className="legend">
          <span><i className="swatch cp-left" /> left half</span>
          <span><i className="swatch cp-right" /> right half</span>
          <span><i className="swatch cp-best" /> closest pair so far</span>
          <span><i className="swatch cp-comparing" /> pair being checked</span>
          <span><i className="swatch cp-strip" /> strip (width 2δ)</span>
          <span><i className="swatch cp-window" /> 2δ × δ window of the scanned point</span>
        </div>
      </div>

      <div className="side-panels">
        <section className="panel cp-result">
          <h3>Closest pair so far</h3>
          <p className="big-number">
            {s.best ? `${pairLabel(s.best)} · ${fmt(s.best.d)}` : '—'}
          </p>
          <ul className="cp-deltas">
            <li>δL (left half): {s.leftPair ? fmt(s.leftPair.d) : '?'}</li>
            <li>δR (right half): {s.rightPair ? fmt(s.rightPair.d) : '?'}</li>
            <li>δ = min(δL, δR): {s.delta !== null ? fmt(s.delta) : '?'}</li>
          </ul>
          {s.bestSource !== null && (
            <p className="hint">
              {s.bestSource === 'strip'
                ? 'Current best straddles the line — found in the strip.'
                : `Current best lives entirely in the ${s.bestSource} half.`}
            </p>
          )}
        </section>

        {s.strip !== null && s.strip.length > 0 && (
          <section className="panel">
            <h3>Strip, in y order</h3>
            <div className="cp-strip-chips">
              {s.strip.map((id, i) => {
                const cls =
                  s.scanIndex !== null && i < s.scanIndex
                    ? 'done'
                    : id === s.active
                      ? 'active'
                      : id === s.target
                        ? s.targetTooFar
                          ? 'too-far'
                          : 'target'
                        : '';
                return (
                  <span key={id} className={`chip strip-chip ${cls}`}>
                    {P(id)}
                  </span>
                );
              })}
            </div>
            <p className="hint">
              Scanned top to bottom; each point is checked only against the few that follow it
              within δ — never more than 7 of them.
            </p>
          </section>
        )}

        <section className="panel">
          <h3>Recursion explorer</h3>
          <div className="explorer-crumbs">
            {crumbs.map((c, i) => (
              <button
                key={c.label}
                className={`crumb${i === crumbs.length - 1 ? ' active' : ''}`}
                onClick={() => setRawPath(c.path)}
              >
                {c.label}
              </button>
            ))}
          </div>
          {focus.base ? (
            <p className="explorer-facts">
              {focus.ids.length} points — base case. With ≤ 3 points the recursion stops dividing
              and measures every pair directly. Closest: {pairLabel(focus.best)} at{' '}
              {fmt(focus.best.d)}.
            </p>
          ) : (
            focus.left &&
            focus.right &&
            focus.delta !== null &&
            focus.strip !== null && (
              <ul className="explorer-facts">
                <li>
                  δL = {fmt(focus.left.best.d)}, δR = {fmt(focus.right.best.d)} → δ ={' '}
                  {fmt(focus.delta)}
                </li>
                <li>
                  strip: {focus.strip.length} point{focus.strip.length === 1 ? '' : 's'},{' '}
                  {focus.scan.filter((e) => e.kind === 'compare').length} checks
                </li>
                <li>
                  result: {pairLabel(focus.best)} at {fmt(focus.best.d)} —{' '}
                  {sourceText(focus.source)}
                </li>
              </ul>
            )
          )}
          <div className="explorer-buttons">
            <button
              disabled={!focus.left}
              onClick={() => setRawPath([...path, 'L'])}
              title="Descend into the left half"
            >
              ⬇ Left half
            </button>
            <button
              disabled={!focus.right}
              onClick={() => setRawPath([...path, 'R'])}
              title="Descend into the right half"
            >
              ⬇ Right half
            </button>
            <button
              disabled={path.length === 0}
              onClick={() => setRawPath(path.slice(0, -1))}
              title="Back up one level"
            >
              ⬆ Up
            </button>
          </div>
          <p className="hint">
            Every level runs the same divide → conquer → strip routine. Descend to see it at
            smaller scales — the results are precomputed, no need to step through each level.
          </p>
        </section>
      </div>
    </div>
  );
}
