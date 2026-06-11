import type { AlgorithmStep } from '../../types.ts';

// ---------------------------------------------------------------------------
// Public state type
// ---------------------------------------------------------------------------

export interface DaisyState {
  phase: 'intro' | 'fill' | 'best' | 'walk' | 'done';
  grid: number[][];
  /** null = not yet computed */
  d: (number | null)[][];
  /** cell being computed during 'fill' */
  current: [number, number] | null;
  /** in-bounds parent cells considered for `current` */
  candidates: [number, number][];
  /** argmax parent (null in row 0 or outside 'fill') */
  chosen: [number, number] | null;
  /** best last-row cell, set from phase 'best' onward */
  bestEnd: [number, number] | null;
  /** full reconstructed optimal path (row 0 → last row), set from 'walk' onward */
  path: [number, number][];
  /** cow position during 'walk'/'done' */
  cow: [number, number] | null;
  /** daisies eaten so far along the walk */
  eaten: number;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Safe array access — returns undefined for out-of-bounds indices. */
function at<T>(arr: T[], i: number): T | undefined {
  return i >= 0 && i < arr.length ? arr[i] : undefined;
}

function at2<T>(mat: T[][], i: number, j: number): T | undefined {
  const row = at(mat, i);
  return row !== undefined ? at(row, j) : undefined;
}

function deepCopyD(d: (number | null)[][]): (number | null)[][] {
  return d.map(row => [...row]);
}

function copyPath(p: [number, number][]): [number, number][] {
  return p.map(([r, c]): [number, number] => [r, c]);
}

/** Write to a 2D (number|null) table at known-valid indices. */
function setD(
  mat: (number | null)[][],
  i: number,
  j: number,
  val: number,
): void {
  const row = mat[i];
  if (row !== undefined) {
    row[j] = val;
  }
}

// ---------------------------------------------------------------------------
// Example grid — 6 rows × 7 cols
//
// Anti-greedy property: starting from col 3 (the best DP start, value 9),
// greedy always picks the highest neighbouring cell value each step.
//
// Greedy path: (0,3)→(1,2)→(2,1)→(3,0)→(4,0)→(5,0)
//   values:      9 +   9 +  9 +  9 +  1 +  1  = 38
//
// DP-optimal path: (0,3)→(1,4)→(2,5)→(3,5)→(4,5)→(5,5)
//   values:          9 +  1 +  9 +  9 +  9 +  9  = 46
//
// The greedy drifts left toward the early 9s in cols 0-2 but ends up trapped
// on the left with low values in rows 4-5. The DP-optimal path drifts one
// step right first (col 3→4) to reach the col-5 chain of 9s in rows 2-5.
//
// Verified: d[5][5] = 46 (computed in trace.test.ts brute-force checks).
// ---------------------------------------------------------------------------

export const exampleGrid: number[][] = [
  [1, 1, 1, 9, 1, 1, 1],
  [1, 1, 9, 1, 1, 1, 1],
  [1, 9, 1, 1, 1, 9, 1],
  [9, 1, 1, 1, 1, 9, 1],
  [1, 1, 1, 1, 1, 9, 1],
  [1, 1, 1, 1, 1, 9, 1],
];

// ---------------------------------------------------------------------------
// randomGrid
// ---------------------------------------------------------------------------

export function randomGrid(
  rows: number,
  cols: number,
  rng: () => number = Math.random,
): number[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => Math.floor(rng() * 10)),
  );
}

// ---------------------------------------------------------------------------
// createDaisySteps
// ---------------------------------------------------------------------------

export function createDaisySteps(
  grid: number[][],
): AlgorithmStep<DaisyState>[] {
  const rows = grid.length;
  const cols = rows > 0 ? (at(grid, 0)?.length ?? 0) : 0;

  // Validate grid is non-empty and rectangular.
  if (rows === 0 || cols === 0) return [];

  const steps: AlgorithmStep<DaisyState>[] = [];

  // Working DP table — mutated in-place; deep-copied per step.
  const d: (number | null)[][] = Array.from({ length: rows }, () =>
    new Array<number | null>(cols).fill(null),
  );

  // -------------------------------------------------------------------------
  // Helper to build a snapshot of current state.
  // -------------------------------------------------------------------------
  function snapshot(
    phase: DaisyState['phase'],
    current: [number, number] | null,
    candidates: [number, number][],
    chosen: [number, number] | null,
    bestEnd: [number, number] | null,
    path: [number, number][],
    cow: [number, number] | null,
    eaten: number,
  ): DaisyState {
    return {
      phase,
      grid, // same reference; grid is never mutated
      d: deepCopyD(d),
      current,
      candidates: candidates.map(([r, c]): [number, number] => [r, c]),
      chosen: chosen !== null ? ([chosen[0], chosen[1]] as [number, number]) : null,
      bestEnd: bestEnd !== null ? ([bestEnd[0], bestEnd[1]] as [number, number]) : null,
      path: copyPath(path),
      cow: cow !== null ? ([cow[0], cow[1]] as [number, number]) : null,
      eaten,
    };
  }

  // -------------------------------------------------------------------------
  // 1. INTRO step
  // -------------------------------------------------------------------------
  steps.push({
    state: snapshot('intro', null, [], null, null, [], null, 0),
    title: 'Problem Setup',
    description:
      `A cow wants to eat as many daisies as possible while falling through ` +
      `this ${rows}×${cols} grid. She starts on any cell in the top row and ` +
      `at each step moves to an adjacent or directly-below cell in the next row. ` +
      `We will use dynamic programming: d[i][j] = maximum total daisies ` +
      `the cow can have eaten upon entering cell (i,j).`,
  });

  // -------------------------------------------------------------------------
  // 2. FILL steps — row by row, left to right
  // -------------------------------------------------------------------------
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const cellVal = at2(grid, i, j) ?? 0;

      if (i === 0) {
        // Base case: no parents.
        setD(d, i, j, cellVal);

        steps.push({
          state: snapshot('fill', [i, j] as [number, number], [], null, null, [], null, 0),
          title: `Base case (0,${j})`,
          description:
            `Row 0 is the starting row — the cow may begin here without coming ` +
            `from anywhere, so d[0][${j}] equals just the daisies in cell ` +
            `(0,${j}), which is ${cellVal}.`,
        });
      } else {
        // Gather in-bounds parent cells: (i-1, j-1), (i-1, j), (i-1, j+1).
        const candidatesHere: [number, number][] = [];
        for (let dj = -1; dj <= 1; dj++) {
          const pj = j + dj;
          if (pj >= 0 && pj < cols) {
            candidatesHere.push([i - 1, pj] as [number, number]);
          }
        }

        // Find argmax (leftmost on tie).
        let bestParentVal = -Infinity;
        let chosenParent: [number, number] | null = null;
        for (const [pr, pc] of candidatesHere) {
          const pVal = at2(d, pr, pc) ?? -Infinity;
          if (pVal > bestParentVal) {
            bestParentVal = pVal;
            chosenParent = [pr, pc] as [number, number];
          }
        }

        setD(d, i, j, bestParentVal + cellVal);

        // Build human-readable description.
        const parentPhrases = candidatesHere.map(([pr, pc]) => {
          const v = at2(d, pr, pc) ?? -Infinity;
          return `(${pr},${pc})=${v}`;
        });
        const tiedParents = candidatesHere.filter(
          ([pr, pc]) => (at2(d, pr, pc) ?? -Infinity) === bestParentVal,
        );
        const hasTie = tiedParents.length > 1;
        const chosenStr =
          chosenParent !== null
            ? `(${chosenParent[0]},${chosenParent[1]})`
            : '—';
        const tieNote = hasTie
          ? ` (tie between ${tiedParents.map(([r, c]) => `(${r},${c})`).join(' and ')} — leftmost wins)`
          : '';

        steps.push({
          state: snapshot(
            'fill',
            [i, j] as [number, number],
            candidatesHere,
            chosenParent,
            null,
            [],
            null,
            0,
          ),
          title: `Fill (${i},${j})`,
          description:
            `Best way to reach (${i},${j}): the cow must come from ` +
            `${parentPhrases.join(', ')}. ` +
            `Taking the best (${bestParentVal} via ${chosenStr})${tieNote} ` +
            `and eating the ${cellVal} daisies here gives d[${i}][${j}] = ${at2(d, i, j)}.`,
        });
      }
    }
  }

  // -------------------------------------------------------------------------
  // 3. BEST step — find max in last row (leftmost on tie)
  // -------------------------------------------------------------------------
  const lastRowIdx = rows - 1;
  let bestEndVal = -Infinity;
  let bestEndCol = 0;
  for (let j = 0; j < cols; j++) {
    const v = at2(d, lastRowIdx, j) ?? -Infinity;
    if (v > bestEndVal) {
      bestEndVal = v;
      bestEndCol = j;
    }
  }
  const bestEnd: [number, number] = [lastRowIdx, bestEndCol];

  // Build tie annotation for the best-step description.
  const tiedLastCols: number[] = [];
  for (let j = 0; j < cols; j++) {
    if ((at2(d, lastRowIdx, j) ?? -Infinity) === bestEndVal) {
      tiedLastCols.push(j);
    }
  }
  const lastTieNote =
    tiedLastCols.length > 1
      ? ` (tie with col${tiedLastCols
          .filter(c => c !== bestEndCol)
          .map(c => ` ${c}`)
          .join('')} — leftmost wins)`
      : '';

  steps.push({
    state: snapshot('best', null, [], null, bestEnd, [], null, 0),
    title: 'Best finish',
    description:
      `The cow may finish in any column of the last row (row ${lastRowIdx}). ` +
      `Scanning it, the maximum accumulated total is ${bestEndVal}, achieved ` +
      `at column ${bestEndCol}${lastTieNote}. That is the answer: ${bestEndVal} daisies total.`,
  });

  // -------------------------------------------------------------------------
  // 4. Reconstruct optimal path by backtracking argmax parents (leftmost on tie)
  // -------------------------------------------------------------------------
  const path: [number, number][] = [];
  {
    let j = bestEndCol;
    path.unshift([lastRowIdx, j] as [number, number]);
    for (let i = lastRowIdx; i > 0; i--) {
      let bpVal = -Infinity;
      let bpJ = j;
      for (let dj = -1; dj <= 1; dj++) {
        const pj = j + dj;
        if (pj >= 0 && pj < cols) {
          const v = at2(d, i - 1, pj) ?? -Infinity;
          if (v > bpVal) {
            bpVal = v;
            bpJ = pj;
          }
        }
      }
      j = bpJ;
      path.unshift([i - 1, j] as [number, number]);
    }
  }

  // -------------------------------------------------------------------------
  // 5. WALK steps — one per row, cow follows the path
  // -------------------------------------------------------------------------
  let eaten = 0;
  for (let step = 0; step < path.length; step++) {
    const [r, c] = path[step] as [number, number];
    eaten += at2(grid, r, c) ?? 0;

    let desc: string;
    if (step === 0) {
      desc =
        `The cow starts at (0,${c}), eating ${at2(grid, 0, c) ?? 0} daisies ` +
        `(d[0][${c}] = ${at2(d, 0, c) ?? 0}). ` +
        `This column is on the optimal path traced back from the best finish ` +
        `at (${lastRowIdx},${bestEnd[1]}).`;
    } else {
      const prev = path[step - 1] as [number, number];
      const direction =
        c < prev[1]
          ? 'diagonally left'
          : c > prev[1]
            ? 'diagonally right'
            : 'straight down';
      const parentDVal = at2(d, r - 1, c) ?? '?';
      desc =
        `The cow moves ${direction} from (${prev[0]},${prev[1]}) to (${r},${c}), ` +
        `eating ${at2(grid, r, c) ?? 0} more daisies (running total: ${eaten}). ` +
        `d[${r - 1}][${c}] = ${parentDVal} was the best accumulated total ` +
        `among the reachable parents of (${r},${c}).`;
    }

    steps.push({
      state: snapshot('walk', null, [], null, bestEnd, path, [r, c] as [number, number], eaten),
      title: `Walk row ${r}`,
      description: desc,
    });
  }

  // -------------------------------------------------------------------------
  // 6. DONE step
  // -------------------------------------------------------------------------
  steps.push({
    state: snapshot(
      'done',
      null,
      [],
      null,
      bestEnd,
      path,
      path[path.length - 1] ?? null,
      eaten,
    ),
    title: 'Done!',
    description:
      `The cow has finished her journey, eating a total of ${eaten} daisies — ` +
      `the maximum possible on this grid. ` +
      `Her optimal path ran through columns ${path.map(([, c]) => c).join(' → ')}.`,
  });

  return steps;
}
