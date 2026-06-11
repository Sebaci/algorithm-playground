import type { AlgorithmViewProps } from '../../types';
import type { DaisyState } from './trace';

type Cell = [number, number];
const at = (list: Cell[], r: number, c: number) => list.some(([pr, pc]) => pr === r && pc === c);
const is = (cell: Cell | null, r: number, c: number) => cell !== null && cell[0] === r && cell[1] === c;

export function DaisyView({ step }: AlgorithmViewProps<DaisyState>) {
  const s = step.state;
  const rows = s.grid.length;
  const cols = s.grid[0]?.length ?? 0;
  const walking = s.phase === 'walk' || s.phase === 'done';

  return (
    <div className="daisy-view">
      <div className="panel viz-panel">
        <p className="formula">
          d(i, j) = max(d(i−1, j−1), d(i−1, j), d(i−1, j+1)) + a(i, j)
          <span className="muted"> — out-of-bounds neighbours are skipped; row 0: d(0, j) = a(0, j)</span>
        </p>
        <div className="daisy-grid" style={{ gridTemplateColumns: `28px repeat(${cols}, 1fr)` }}>
          <span className="grid-corner" />
          {Array.from({ length: cols }, (_, c) => (
            <span key={c} className="grid-header">j={c}</span>
          ))}
          {s.grid.map((row, r) => (
            <DaisyRow key={r} r={r} row={row} s={s} walking={walking} />
          ))}
        </div>
        <div className="legend">
          <span><i className="swatch cell-current" /> cell being computed</span>
          <span><i className="swatch cell-candidate" /> candidate parents</span>
          <span><i className="swatch cell-chosen" /> best parent</span>
          <span><i className="swatch cell-path" /> optimal path</span>
          <span>🐄 the cow &nbsp; 🌼 daisies</span>
        </div>
      </div>

      <div className="side-panels">
        <section className="panel daisy-counter">
          <h3>{walking ? 'Daisies eaten' : 'Best total so far'}</h3>
          <p className="big-number">
            {walking
              ? `${s.eaten} 🌼`
              : s.bestEnd
                ? `${s.d[s.bestEnd[0]]?.[s.bestEnd[1]] ?? 0} 🌼`
                : s.current && s.d[s.current[0]]?.[s.current[1]] != null
                  ? `${s.d[s.current[0]]![s.current[1]]} 🌼`
                  : '—'}
          </p>
          {walking && s.bestEnd && (
            <p className="hint">
              Target: {s.d[s.bestEnd[0]]?.[s.bestEnd[1]]} 🌼 when the cow reaches row {rows - 1}.
            </p>
          )}
        </section>
        <section className="panel">
          <h3>How to read a cell</h3>
          <p className="hint">
            Top: a(i,j), the daisies growing there. Bottom badge: d(i,j), the most daisies any walk
            from row 0 can have eaten on arriving here. The answer is the largest d in the last row.
          </p>
        </section>
      </div>
    </div>
  );
}

function DaisyRow({ r, row, s, walking }: { r: number; row: number[]; s: DaisyState; walking: boolean }) {
  return (
    <>
      <span className="grid-header">i={r}</span>
      {row.map((a, c) => {
        const d = s.d[r]?.[c] ?? null;
        const classes = ['daisy-cell'];
        if (d !== null) classes.push('computed');
        if (is(s.current, r, c)) classes.push('current');
        if (at(s.candidates, r, c)) classes.push('candidate');
        if (is(s.chosen, r, c)) classes.push('chosen');
        if (is(s.bestEnd, r, c)) classes.push('best-end');
        if (walking && at(s.path, r, c)) classes.push('path');
        const hasCow = is(s.cow, r, c);
        return (
          <div key={c} className={classes.join(' ')}>
            <span className="daisy-count">
              {a} 🌼
            </span>
            {hasCow && <span className="cow">🐄</span>}
            {d !== null && <span className="d-badge">d={d}</span>}
          </div>
        );
      })}
    </>
  );
}
