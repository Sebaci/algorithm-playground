import type { AlgorithmViewProps } from '../../types';
import { fmt, type ClosestPairState } from './trace';

/**
 * The two claims the combine step rests on: the strip needs only width 2δ,
 * and each strip point needs at most 7 comparisons. Like the Dijkstra notes,
 * the argument is instantiated live with on-screen numbers during strip steps.
 */
export function ClosestPairNotes({ step }: AlgorithmViewProps<ClosestPairState>) {
  const s = step.state;
  const inStrip =
    s.phase === 'strip-build' || s.phase === 'strip-compare' || s.phase === 'strip-advance';
  const anchorChecks =
    s.active !== null ? s.comparisons.filter((c) => c.a === s.active).length : 0;

  return (
    <section className="panel notes">
      <h2>Why the strip works: width 2δ, at most 7 checks per point</h2>
      <p className="invariant">
        <strong>After the two recursive calls</strong> we know δ = min(δL, δR): no two points{' '}
        <em>on the same side</em> are closer than δ. The only pairs that could still beat δ have
        one point on each side — and if such a pair is closer than δ, both its points lie within δ
        of the line, since already their horizontal distance alone would otherwise be ≥ δ. That is
        the whole strip: everything else is provably irrelevant.
      </p>

      {inStrip && s.active !== null && s.delta !== null ? (
        <div className="proof-live">
          <h3>Right now on screen</h3>
          <p>
            δ = {fmt(s.delta)}, so the strip is {fmt(2 * s.delta)} wide. P{s.active} has made{' '}
            {anchorChecks} check{anchorChecks === 1 ? '' : 's'} so far — the orange box on the
            plane is exactly the 2δ × δ rectangle below, and it can never contain more than 7
            other strip points, no matter how the {s.points.length} points are placed.
          </p>
        </div>
      ) : (
        <p className="hint">
          ▶ Play to the strip stage — this note then tracks, live, how many checks the current
          point has made (never more than 7).
        </p>
      )}

      <p>
        Why at most 7? Take any strip point p and the points that come <em>after</em> it in y
        order. A partner q closer than δ must be less than δ below p and within δ of the line —
        inside this 2δ × δ rectangle:
      </p>

      <StripPackingDiagram />

      <p>
        Cut the rectangle into eight squares of side δ/2. Two points inside the same square would
        be at most (δ/2)·√2 ≈ 0.71 δ apart — but each square lies entirely on one side of the
        line, and no two same-side points are closer than δ. So <strong>each square holds at most
        one point</strong>: the rectangle holds at most 8 points including p itself, leaving at
        most 7 candidates to check. In practice the scan stops even earlier — as soon as the next
        point in y order is already δ or more below, everything after it is, too. The constant 7
        is what makes the combine step O(n) and the whole recurrence work out.
      </p>

      <details>
        <summary>Where does O(n log n) come from?</summary>
        <p>
          Each call does linear work: splitting the x-sorted slice is O(1), partitioning the
          y-sorted list into the two halves is O(n), filtering the strip is O(n), and scanning it
          is ≤ 7 checks per point — O(n) again. Two recursive calls on halves plus O(n) of local
          work is the merge-sort recurrence: T(n) = 2·T(n/2) + O(n) = O(n log n). Add the two
          one-time sorts, O(n log n) each, and the total stays O(n log n).
        </p>
        <p>
          The preprocessing is what protects this bound. If each call sorted its own strip by y
          from scratch, the O(n) local work would become O(n log n) and the total would grow to
          O(n log² n) — still fast, but the presorted-y version shows a classic trick: pay for
          order once, then <em>maintain</em> it down the recursion instead of recomputing it.
        </p>
      </details>

      <details>
        <summary>Can a same-side pair in the strip win?</summary>
        <p>
          No — and the scan doesn't need to care. The strip may well contain two points from the
          same half, and the scan will happily measure them, but their distance is at least that
          half's own closest distance, which is ≥ δ. Only straddling pairs can come in under δ,
          which is why every "new best!" moment in the animation crosses the line. The algorithm
          doesn't test for sides because it doesn't have to: the wasted checks are already inside
          the ≤ 7 budget.
        </p>
      </details>

      <details>
        <summary>Is 7 the best possible constant?</summary>
        <p>
          It's the constant this packing argument yields, and the worst case needs points placed
          exactly at square corners at exact distance δ — with real data the early exit usually
          stops after 1–3 checks (watch the "done after k checks" steps). Finer arguments shave
          the bound further, but for the complexity all that matters is that it is <em>some</em>{' '}
          constant: 7, 5, or 31 would all leave the combine step linear.
        </p>
      </details>
    </section>
  );
}

/**
 * The classic figure: a strip point p, the 2δ × δ rectangle where any closer
 * partner must lie, cut into eight δ/2 squares of at most one point each.
 */
function StripPackingDiagram() {
  const d = 120; // δ in diagram units
  const midX = 260;
  const top = 74;
  const left = midX - d;
  const right = midX + d;
  const bottom = top + d;

  // One point per square (7 partners; the 8th square is "used up" by p, which
  // sits on the top edge, on the line). Left-half dots vs right-half dots.
  const leftDots: [number, number][] = [
    [168, 108],
    [232, 168],
    [152, 164],
  ];
  const rightDots: [number, number][] = [
    [302, 96],
    [352, 112],
    [286, 170],
    [350, 168],
  ];

  return (
    <figure className="cp-diagram-wrap">
      <svg
        className="cp-diagram"
        viewBox="0 0 520 262"
        role="img"
        aria-label="A 2δ by δ rectangle around the dividing line, cut into eight δ/2 squares, each holding at most one point"
      >
        <rect className="diag-strip" x={left} y={8} width={2 * d} height={246} />
        <line className="diag-mid" x1={midX} y1={8} x2={midX} y2={254} />
        <rect className="diag-box" x={left} y={top} width={2 * d} height={d} />
        {/* δ/2 grid */}
        <line className="diag-grid" x1={left + d / 2} y1={top} x2={left + d / 2} y2={bottom} />
        <line className="diag-grid" x1={right - d / 2} y1={top} x2={right - d / 2} y2={bottom} />
        <line className="diag-grid" x1={left} y1={top + d / 2} x2={right} y2={top + d / 2} />

        {leftDots.map(([x, y]) => (
          <circle key={`l${x}-${y}`} className="diag-dot left" cx={x} cy={y} r={6} />
        ))}
        {rightDots.map(([x, y]) => (
          <circle key={`r${x}-${y}`} className="diag-dot right" cx={x} cy={y} r={6} />
        ))}
        <circle className="diag-p" cx={midX} cy={top} r={7} />
        <text className="diag-label strong" x={midX + 14} y={top - 10}>p</text>

        <text className="diag-label" x={midX} y={34} textAnchor="middle">
          the strip
        </text>
        <text className="diag-label" x={midX + 6} y={248} textAnchor="start">
          dividing line
        </text>
        <text className="diag-label" x={midX} y={top + d + 20} textAnchor="middle">
          ⟵ 2δ ⟶
        </text>
        <text className="diag-label" x={right + 10} y={top + d / 2 + 4} textAnchor="start">
          δ
        </text>
        <text className="diag-label" x={left + d / 4} y={top - 8} textAnchor="middle">
          δ/2
        </text>
      </svg>
      <figcaption className="hint">
        Any partner of p closer than δ lies in the 2δ × δ rectangle below p (p is scanned before
        everything under it). Each δ/2 square is on one side of the line, so it fits at most one
        point — at most 8 in the rectangle, and one of them is p.
      </figcaption>
    </figure>
  );
}
