import { describe, it, expect } from 'vitest';
import {
  createDaisySteps,
  randomGrid,
  exampleGrid,
  type DaisyState,
} from './trace.ts';
import type { AlgorithmStep } from '../../types.ts';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Brute-force: enumerate every possible path (start col × sequence of moves). */
function bruteForceMax(grid: number[][]): number {
  const rows = grid.length;
  if (rows === 0) return 0;
  const cols = grid[0]?.length ?? 0;
  if (cols === 0) return 0;

  let best = -Infinity;

  function dfs(row: number, col: number, acc: number): void {
    const cellVal = grid[row]?.[col] ?? 0;
    const total = acc + cellVal;
    if (row === rows - 1) {
      if (total > best) best = total;
      return;
    }
    for (const dc of [-1, 0, 1]) {
      const nc = col + dc;
      if (nc >= 0 && nc < cols) {
        dfs(row + 1, nc, total);
      }
    }
  }

  for (let startCol = 0; startCol < cols; startCol++) {
    dfs(0, startCol, 0);
  }

  return best;
}

/** Extract the final `eaten` value from the last step. */
function finalEaten(steps: AlgorithmStep<DaisyState>[]): number {
  return steps[steps.length - 1]?.state.eaten ?? -1;
}

/** Extract the final d[bestEnd] value from the done step. */
function dAtBestEnd(steps: AlgorithmStep<DaisyState>[]): number | null {
  const last = steps[steps.length - 1];
  if (!last) return null;
  const { d, bestEnd } = last.state;
  if (!bestEnd) return null;
  return d[bestEnd[0]]?.[bestEnd[1]] ?? null;
}

/** Seeded LCG pseudo-random generator (deterministic across runs). */
function makeLCG(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    // Map to [0, 1)
    return ((s >>> 0) / 4294967296);
  };
}

// ---------------------------------------------------------------------------
// Correctness vs. brute force
// ---------------------------------------------------------------------------

describe('createDaisySteps correctness vs brute force', () => {
  const configs: Array<{ rows: number; cols: number; seed: number }> = [
    { rows: 4, cols: 5, seed: 1 },
    { rows: 5, cols: 4, seed: 2 },
    { rows: 1, cols: 3, seed: 3 },
    { rows: 3, cols: 1, seed: 4 },
    { rows: 3, cols: 3, seed: 5 },
    { rows: 6, cols: 6, seed: 42 },
  ];

  for (const { rows, cols, seed } of configs) {
    it(`matches brute force on ${rows}×${cols} grid (seed ${seed})`, () => {
      const grid = randomGrid(rows, cols, makeLCG(seed));
      const steps = createDaisySteps(grid);
      const expected = bruteForceMax(grid);
      expect(finalEaten(steps)).toBe(expected);
    });
  }
});

// ---------------------------------------------------------------------------
// Path validity
// ---------------------------------------------------------------------------

describe('path validity', () => {
  it('path starts in row 0 and ends in last row', () => {
    const grid = randomGrid(5, 5, makeLCG(10));
    const steps = createDaisySteps(grid);
    const doneStep = steps[steps.length - 1];
    expect(doneStep).toBeDefined();
    const { path } = doneStep!.state;
    const rows = grid.length;
    const cols = grid[0]?.length ?? 0;

    expect(path.length).toBe(rows);
    expect(path[0]?.[0]).toBe(0);
    expect(path[rows - 1]?.[0]).toBe(rows - 1);

    for (let k = 1; k < path.length; k++) {
      const prev = path[k - 1]!;
      const curr = path[k]!;
      // Row advances by exactly 1.
      expect(curr[0] - prev[0]).toBe(1);
      // Column changes by -1, 0, or +1.
      expect(Math.abs(curr[1] - prev[1])).toBeLessThanOrEqual(1);
      // Both within bounds.
      expect(curr[1]).toBeGreaterThanOrEqual(0);
      expect(curr[1]).toBeLessThan(cols);
    }
  });

  it('sum of grid values along path equals final eaten and d[bestEnd]', () => {
    const grid = randomGrid(6, 5, makeLCG(20));
    const steps = createDaisySteps(grid);
    const doneStep = steps[steps.length - 1];
    expect(doneStep).toBeDefined();
    const { path, eaten, bestEnd, d } = doneStep!.state;

    const pathSum = path.reduce((acc, [r, c]) => acc + (grid[r]?.[c] ?? 0), 0);
    expect(pathSum).toBe(eaten);

    if (bestEnd) {
      const dVal = d[bestEnd[0]]?.[bestEnd[1]];
      expect(dVal).toBe(eaten);
    }
  });
});

// ---------------------------------------------------------------------------
// Boundary: single-column grid
// ---------------------------------------------------------------------------

describe('boundary: single-column grid', () => {
  it('single column with multiple rows', () => {
    const grid = [[3], [5], [2], [8]];
    const steps = createDaisySteps(grid);
    expect(finalEaten(steps)).toBe(18); // 3+5+2+8
    expect(bruteForceMax(grid)).toBe(18);

    const doneStep = steps[steps.length - 1];
    expect(doneStep?.state.path).toEqual([[0, 0], [1, 0], [2, 0], [3, 0]]);
  });

  it('single-row grid', () => {
    const grid = [[4, 1, 7, 2]];
    const steps = createDaisySteps(grid);
    expect(finalEaten(steps)).toBe(7); // max of the only row
    expect(bruteForceMax(grid)).toBe(7);
  });
});

// ---------------------------------------------------------------------------
// Snapshot isolation: mutating one step's d must not affect another
// ---------------------------------------------------------------------------

describe('snapshot isolation', () => {
  it('mutating d in one step does not affect another step', () => {
    const grid = randomGrid(4, 4, makeLCG(99));
    const steps = createDaisySteps(grid);

    // Pick two distinct fill steps.
    const fillSteps = steps.filter(s => s.state.phase === 'fill');
    expect(fillSteps.length).toBeGreaterThanOrEqual(2);

    const stepA = fillSteps[0]!;
    const stepB = fillSteps[fillSteps.length - 1]!;

    // Record stepB's d values before mutation.
    const bSnapshot = stepB.state.d.map(row => [...row]);

    // Mutate stepA's d.
    const aD = stepA.state.d;
    for (let i = 0; i < aD.length; i++) {
      for (let j = 0; j < (aD[i]?.length ?? 0); j++) {
        if (aD[i] !== undefined) {
          (aD[i] as (number | null)[])[j] = 9999;
        }
      }
    }

    // stepB's d must be unchanged.
    expect(stepB.state.d).toEqual(bSnapshot);
  });
});

// ---------------------------------------------------------------------------
// exampleGrid anti-greedy property
// ---------------------------------------------------------------------------

describe('exampleGrid anti-greedy property', () => {
  it('DP optimal sum is strictly greater than greedy sum from the optimal start', () => {
    const steps = createDaisySteps(exampleGrid);
    const doneStep = steps[steps.length - 1];
    expect(doneStep).toBeDefined();

    const { path, eaten } = doneStep!.state;
    const rows = exampleGrid.length;
    const cols = exampleGrid[0]?.length ?? 0;

    // DP optimal start column.
    const startCol = path[0]?.[1] ?? 0;

    // Greedy: at each row, pick the neighbour with the highest grid value
    // (leftmost on tie).
    let greedyCol = startCol;
    let greedySum = exampleGrid[0]?.[startCol] ?? 0;
    for (let row = 1; row < rows; row++) {
      let bestVal = -Infinity;
      let bestCol = greedyCol;
      for (let dc = -1; dc <= 1; dc++) {
        const nc = greedyCol + dc;
        if (nc >= 0 && nc < cols) {
          const v = exampleGrid[row]?.[nc] ?? 0;
          if (v > bestVal) {
            bestVal = v;
            bestCol = nc;
          }
        }
      }
      greedyCol = bestCol;
      greedySum += exampleGrid[row]?.[greedyCol] ?? 0;
    }

    // DP must strictly beat greedy.
    expect(eaten).toBeGreaterThan(greedySum);
  });

  it('exampleGrid DP optimal equals brute-force optimal', () => {
    expect(bruteForceMax(exampleGrid)).toBe(finalEaten(createDaisySteps(exampleGrid)));
  });
});

// ---------------------------------------------------------------------------
// Step metadata: phases and descriptions
// ---------------------------------------------------------------------------

describe('step metadata', () => {
  it('every step has non-empty description and title', () => {
    const steps = createDaisySteps(exampleGrid);
    for (const step of steps) {
      expect(step.description.trim().length).toBeGreaterThan(0);
      expect(step.title.trim().length).toBeGreaterThan(0);
    }
  });

  it('phases appear in documented order', () => {
    const steps = createDaisySteps(exampleGrid);
    const phases = steps.map(s => s.state.phase);

    // Must start with intro.
    expect(phases[0]).toBe('intro');

    // After intro, all fill steps come first.
    const firstNonFill = phases.findIndex((p, i) => i > 0 && p !== 'fill');
    expect(firstNonFill).toBeGreaterThan(0);
    for (let i = 1; i < firstNonFill; i++) {
      expect(phases[i]).toBe('fill');
    }

    // Then best.
    expect(phases[firstNonFill]).toBe('best');

    // Then walk steps.
    const walkStart = firstNonFill + 1;
    const firstNonWalk = phases.findIndex((p, i) => i >= walkStart && p !== 'walk');
    expect(firstNonWalk).toBeGreaterThan(walkStart);
    for (let i = walkStart; i < firstNonWalk; i++) {
      expect(phases[i]).toBe('walk');
    }

    // Then done.
    expect(phases[firstNonWalk]).toBe('done');
    expect(phases.length - 1).toBe(firstNonWalk);
  });

  it('number of fill steps equals rows*cols', () => {
    const rows = 3;
    const cols = 4;
    const grid = randomGrid(rows, cols, makeLCG(7));
    const steps = createDaisySteps(grid);
    const fillCount = steps.filter(s => s.state.phase === 'fill').length;
    expect(fillCount).toBe(rows * cols);
  });

  it('number of walk steps equals number of rows', () => {
    const rows = 5;
    const cols = 4;
    const grid = randomGrid(rows, cols, makeLCG(8));
    const steps = createDaisySteps(grid);
    const walkCount = steps.filter(s => s.state.phase === 'walk').length;
    expect(walkCount).toBe(rows);
  });

  it('d[bestEnd] matches eaten in the done step', () => {
    const steps = createDaisySteps(exampleGrid);
    const val = dAtBestEnd(steps);
    expect(val).toBe(finalEaten(steps));
  });
});
