import type { AlgorithmStep } from '../../types';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface Pt {
  /** 1-based rank in x-sorted order — points are labeled P1…Pn on screen. */
  id: number;
  x: number;
  y: number;
}

export interface PairInfo {
  a: number;
  b: number;
  d: number;
}

export type ScanEvent =
  /** One distance check between strip points i and j (j follows i in y order). */
  | { kind: 'compare'; i: number; j: number; d: number; improved: boolean }
  /**
   * Anchor i is finished: either `tooFar` is the first following point whose
   * y-gap alone is ≥ δ (everything after is even farther), or the strip ran out.
   */
  | { kind: 'advance'; i: number; tooFar: number | null; count: number };

/**
 * One call of the recursion, fully solved. The tree is precomputed once and
 * shared by every step snapshot so the view can let the user descend into any
 * sub-call without replaying it.
 */
export interface CallNode {
  /** Point ids of this call, in x order (a contiguous range of labels). */
  ids: number[];
  depth: number;
  /** ≤ 3 points: solved by brute force, no split. */
  base: boolean;
  midX: number | null;
  left: CallNode | null;
  right: CallNode | null;
  /** min(δ_left, δ_right) — the bar the strip has to beat. */
  delta: number | null;
  /** Ids within δ of the dividing line, in ascending y order. */
  strip: number[] | null;
  /** Full log of the strip scan at this node. */
  scan: ScanEvent[];
  /** Best straddling pair found in the strip (< δ), if any. */
  stripPair: PairInfo | null;
  best: PairInfo;
  source: 'base' | 'left' | 'right' | 'strip';
}

export type ClosestPairPhase =
  | 'init'
  | 'sort-x'
  | 'sort-y'
  | 'divide'
  | 'solve-left'
  | 'solve-right'
  | 'delta'
  | 'strip-build'
  | 'strip-compare'
  | 'strip-advance'
  | 'done';

export interface Comparison {
  a: number;
  b: number;
  d: number;
  improved: boolean;
}

export interface ClosestPairState {
  phase: ClosestPairPhase;
  /** All points, ordered by id (= x order). Never mutated. */
  points: Pt[];
  /** The solved recursion tree (same reference in every step). */
  tree: CallNode;
  /** Labels appear once the points have been sorted by x. */
  labeled: boolean;
  midX: number | null;
  leftPair: PairInfo | null;
  rightPair: PairInfo | null;
  /** min(δL, δR); fixed once set — strip membership and scan bounds use it. */
  delta: number | null;
  strip: number[] | null;
  /** Index of the active anchor within `strip`. */
  scanIndex: number | null;
  /** Active anchor id during the strip scan. */
  active: number | null;
  /** Point currently compared with (or the first too-far point on advance). */
  target: number | null;
  targetTooFar: boolean;
  /** All strip comparisons made so far, in order. */
  comparisons: Comparison[];
  best: PairInfo | null;
  bestSource: 'left' | 'right' | 'strip' | null;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Array access that encodes "this index is known to be valid". */
function nth<T>(arr: readonly T[], i: number): T {
  const v = arr[i];
  if (v === undefined) throw new Error(`index ${i} out of range`);
  return v;
}

/** Look up a point by its 1-based id (points are stored in id order). */
export function pointById(points: readonly Pt[], id: number): Pt {
  const p = points[id - 1];
  if (!p || p.id !== id) throw new Error(`no point with id ${id}`);
  return p;
}

function dist(a: Pt, b: Pt): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function fmt(d: number): string {
  return Number.isInteger(d) ? String(d) : d.toFixed(1);
}

export function samePair(p: PairInfo | null, q: PairInfo | null): boolean {
  return p !== null && q !== null && p.a === q.a && p.b === q.b;
}

const P = (id: number) => `P${id}`;
const pairLabel = (p: PairInfo) => `${P(p.a)}–${P(p.b)}`;

// ---------------------------------------------------------------------------
// Solver — builds the full recursion tree
// ---------------------------------------------------------------------------

function bruteBest(points: readonly Pt[], ids: readonly number[]): PairInfo {
  let best: PairInfo | null = null;
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = pointById(points, nth(ids, i));
      const b = pointById(points, nth(ids, j));
      const d = dist(a, b);
      if (best === null || d < best.d) best = { a: a.id, b: b.id, d };
    }
  }
  if (best === null) throw new Error('need at least 2 points');
  return best;
}

function solve(
  points: readonly Pt[],
  byX: number[],
  byY: number[],
  depth: number,
): CallNode {
  const n = byX.length;
  if (n <= 3) {
    return {
      ids: byX,
      depth,
      base: true,
      midX: null,
      left: null,
      right: null,
      delta: null,
      strip: null,
      scan: [],
      stripPair: null,
      best: bruteBest(points, byX),
      source: 'base',
    };
  }

  // Divide: split the x-sorted ids in half; the y-sorted list is partitioned
  // in linear time (merge sort's merge, run backwards) so no call ever sorts.
  const half = Math.floor(n / 2);
  const leftByX = byX.slice(0, half);
  const rightByX = byX.slice(half);
  const leftSet = new Set(leftByX);
  const leftByY = byY.filter((id) => leftSet.has(id));
  const rightByY = byY.filter((id) => !leftSet.has(id));
  const midX =
    (pointById(points, nth(byX, half - 1)).x + pointById(points, nth(byX, half)).x) / 2;

  const left = solve(points, leftByX, leftByY, depth + 1);
  const right = solve(points, rightByX, rightByY, depth + 1);

  // Combine: only straddling pairs closer than δ can improve, and both their
  // points must lie within δ of the line — hence the 2δ-wide strip.
  const delta = Math.min(left.best.d, right.best.d);
  const strip = byY.filter((id) => Math.abs(pointById(points, id).x - midX) < delta);

  let best = left.best.d <= right.best.d ? left.best : right.best;
  let source: CallNode['source'] = left.best.d <= right.best.d ? 'left' : 'right';
  let stripPair: PairInfo | null = null;
  const scan: ScanEvent[] = [];

  for (let i = 0; i < strip.length; i++) {
    const aId = nth(strip, i);
    const a = pointById(points, aId);
    let count = 0;
    let tooFar: number | null = null;
    for (let j = i + 1; j < strip.length; j++) {
      const bId = nth(strip, j);
      const b = pointById(points, bId);
      // Points are in y order: once the y-gap alone reaches δ, every later
      // point is even farther — stop. (Geometry caps `count` at 7.)
      if (b.y - a.y >= delta) {
        tooFar = bId;
        break;
      }
      const d = dist(a, b);
      const improved = d < best.d;
      scan.push({ kind: 'compare', i: aId, j: bId, d, improved });
      count++;
      if (improved) {
        best = { a: aId, b: bId, d };
        stripPair = best;
        source = 'strip';
      }
    }
    // The last anchor has nobody after it — no event needed.
    if (i < strip.length - 1) scan.push({ kind: 'advance', i: aId, tooFar, count });
  }

  return {
    ids: byX,
    depth,
    base: false,
    midX,
    left,
    right,
    delta,
    strip,
    scan,
    stripPair,
    best,
    source,
  };
}

export function solveClosestPair(points: readonly Pt[]): CallNode {
  if (points.length < 2) throw new Error('need at least 2 points');
  const byX = [...points].sort((a, b) => a.x - b.x || a.y - b.y).map((p) => p.id);
  const byY = [...points].sort((a, b) => a.y - b.y || a.x - b.x).map((p) => p.id);
  return solve(points, byX, byY, 0);
}

// ---------------------------------------------------------------------------
// Point generation
// ---------------------------------------------------------------------------

export const PLANE_W = 720;
export const PLANE_H = 440;
const MARGIN = 34;
/** Points are kept at least this far apart so the plane stays readable. */
export const MIN_SEP = 26;
export const DEFAULT_N = 24;

/** Deterministic PRNG (mulberry32) for the curated example and tests. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sort raw coordinates by x and assign 1-based ids in that order. */
export function assignIds(raw: readonly { x: number; y: number }[]): Pt[] {
  return [...raw]
    .sort((a, b) => a.x - b.x || a.y - b.y)
    .map((p, i) => ({ id: i + 1, x: p.x, y: p.y }));
}

export function generatePoints(n: number, rng: () => number = Math.random): Pt[] {
  const raw: { x: number; y: number }[] = [];
  let guard = 0;
  while (raw.length < n && guard++ < 50000) {
    const x = Math.round(MARGIN + rng() * (PLANE_W - 2 * MARGIN));
    const y = Math.round(MARGIN + rng() * (PLANE_H - 2 * MARGIN));
    const ok = raw.every(
      // Distinct x (≥ 3 apart) keeps every median line clean of ties.
      (p) => Math.hypot(p.x - x, p.y - y) >= MIN_SEP && Math.abs(p.x - x) >= 3,
    );
    if (ok) raw.push({ x, y });
  }
  return assignIds(raw);
}

/**
 * Seed chosen (see trace.test.ts, which pins these properties) so that the
 * first example shows the crucial case: the overall closest pair straddles
 * the dividing line and is only found in the strip.
 */
export const CURATED_SEED = 20262974;

export function curatedPoints(): Pt[] {
  return generatePoints(DEFAULT_N, mulberry32(CURATED_SEED));
}

/**
 * Random points for "New example", re-rolled (bounded) until the top-level
 * strip is non-trivial so the combine stage has something to show.
 */
export function interestingPoints(n: number = DEFAULT_N, rng: () => number = Math.random): Pt[] {
  let pts = generatePoints(n, rng);
  for (let t = 0; t < 50; t++) {
    const root = solveClosestPair(pts);
    if (!root.base && (root.strip?.length ?? 0) >= 2) return pts;
    pts = generatePoints(n, rng);
  }
  return pts;
}

// ---------------------------------------------------------------------------
// Step generation — the top-level call in detail, recursion collapsed
// ---------------------------------------------------------------------------

export function createClosestPairSteps(points: Pt[]): AlgorithmStep<ClosestPairState>[] {
  const tree = solveClosestPair(points);
  const n = points.length;
  const pairsTotal = (n * (n - 1)) / 2;
  const steps: AlgorithmStep<ClosestPairState>[] = [];

  let labeled = false;
  let midX: number | null = null;
  let leftPair: PairInfo | null = null;
  let rightPair: PairInfo | null = null;
  let delta: number | null = null;
  let strip: number[] | null = null;
  let scanIndex: number | null = null;
  let active: number | null = null;
  let target: number | null = null;
  let targetTooFar = false;
  const comparisons: Comparison[] = [];
  let best: PairInfo | null = null;
  let bestSource: ClosestPairState['bestSource'] = null;

  const push = (phase: ClosestPairPhase, title: string, description: string) => {
    steps.push({
      title,
      description,
      state: {
        phase,
        points,
        tree,
        labeled,
        midX,
        leftPair,
        rightPair,
        delta,
        strip,
        scanIndex,
        active,
        target,
        targetTooFar,
        comparisons: [...comparisons],
        best,
        bestSource,
      },
    });
  };

  push(
    'init',
    'The problem',
    `${n} points on a plane; we want the pair with the smallest distance between them. ` +
      `Checking every pair would take ${pairsTotal} distance computations — fine for ${n} points, but O(n²) in general. ` +
      `Divide and conquer brings it down to O(n log n), and the whole trick is understanding why ` +
      `"solve the two halves separately" is almost — but not quite — enough.`,
  );

  labeled = true;
  push(
    'sort-x',
    'Preprocess: sort by x',
    `Before any recursion, sort the points by x once — the labels P1…P${n} show that order. ` +
      `Now every call can split its points around a vertical line through its median in O(1), ` +
      `just by cutting its slice of the sorted array in half, and both halves stay x-sorted for their own splits.`,
  );

  push(
    'sort-y',
    'Preprocess: sort by y',
    `We also prepare a second list of the same points sorted by y. It matters in the "strip" stage later, ` +
      `where each call needs its points in y order. Re-sorting there would cost O(n log n) per level — O(n log² n) overall — ` +
      `so instead every call hands each half its points still in y order via a linear-time partition ` +
      `(merge sort's merge, run in reverse). Two O(n log n) sorts up front, then never again.`,
  );

  if (tree.base || !tree.left || !tree.right || tree.midX === null || tree.delta === null || tree.strip === null) {
    // Tiny inputs (n ≤ 3) never recurse — used by tests, not by the page.
    best = tree.best;
    push(
      'done',
      'Done (base case)',
      `With only ${n} points there is nothing to divide: the recursion measures all ${pairsTotal} pairs directly. ` +
        `Closest pair: ${pairLabel(tree.best)} at distance ${fmt(tree.best.d)}.`,
    );
    return steps;
  }

  const leftNode = tree.left;
  const rightNode = tree.right;
  midX = tree.midX;
  const lastLeft = nth(leftNode.ids, leftNode.ids.length - 1);
  const firstRight = nth(rightNode.ids, 0);

  push(
    'divide',
    `Divide at x = ${fmt(midX)}`,
    `The median line x = ${fmt(midX)}, halfway between ${P(lastLeft)} and ${P(firstRight)}, splits the points into ` +
      `${P(nth(leftNode.ids, 0))}–${P(lastLeft)} and ${P(firstRight)}–${P(nth(rightNode.ids, rightNode.ids.length - 1))}. ` +
      `The closest pair overall is either entirely in the left half, entirely in the right half, or split by the line — ` +
      `one point on each side. The recursion handles the first two cases; the third one nobody handles for us, ` +
      `and dealing with it cheaply is the heart of this algorithm.`,
  );

  leftPair = leftNode.best;
  push(
    'solve-left',
    `Left half solved: δL = ${fmt(leftPair.d)}`,
    `The recursion solves the left half exactly the way we are solving the whole set — its own median, ` +
      `two quarter-size halves, its own strip. We don't replay those levels here, because the idea is identical ` +
      `at every scale; use the recursion explorer next to the plane to descend into any call and see for yourself. ` +
      `What matters is the result: the closest pair within the left half is ${pairLabel(leftPair)}, ` +
      `at distance δL = ${fmt(leftPair.d)}.`,
  );

  rightPair = rightNode.best;
  push(
    'solve-right',
    `Right half solved: δR = ${fmt(rightPair.d)}`,
    `Same for the right half: the recursion returns its closest pair, ${pairLabel(rightPair)}, ` +
      `at distance δR = ${fmt(rightPair.d)}. Both halves are done — but notice that no distance between ` +
      `a left point and a right point has ever been measured. The dividing line kept them in separate calls.`,
  );

  delta = tree.delta;
  const deltaFromLeft = leftPair.d <= rightPair.d;
  best = deltaFromLeft ? leftPair : rightPair;
  bestSource = deltaFromLeft ? 'left' : 'right';
  push(
    'delta',
    `δ = min(δL, δR) = ${fmt(delta)}`,
    `The best pair living entirely inside one half is ${pairLabel(best)} at δ = ${fmt(delta)}. ` +
      `Can we declare victory? Not yet — a pair straddling the line could still be closer. ` +
      `But δ narrows the search enormously: a straddling pair can only beat δ if both its points lie ` +
      `within δ of the line, because otherwise its horizontal span alone is already ≥ δ.`,
  );

  strip = tree.strip;
  const stripLabels = strip.map(P).join(', ');
  if (strip.length <= 1) {
    push(
      'strip-build',
      `Build the strip: ${strip.length} point${strip.length === 1 ? '' : 's'}`,
      `Keep only the points with |x − ${fmt(midX)}| < δ: ` +
        (strip.length === 0
          ? `the strip is empty. No point is even close to the line, so no straddling pair can possibly beat δ.`
          : `only ${stripLabels} qualifies. A pair needs two points, so nothing here can beat δ.`),
    );
  } else {
    push(
      'strip-build',
      `Build the strip: ${strip.length} points`,
      `Keep only the points with |x − ${fmt(midX)}| < δ — the strip holds ${stripLabels} ` +
        `(${strip.length} of ${n} points). We read them out of the y-sorted list, so they arrive ordered ` +
        `top to bottom for free — the preprocessing paying off. Now scan them in that order: each point is compared ` +
        `only with points that follow it within δ in y, since anything farther down the list is already ≥ δ away vertically.`,
    );
  }

  for (const ev of tree.scan) {
    scanIndex = strip.indexOf(ev.i);
    if (ev.kind === 'compare') {
      active = ev.i;
      target = ev.j;
      targetTooFar = false;
      const prevBestD = best ? best.d : delta;
      comparisons.push({ a: ev.i, b: ev.j, d: ev.d, improved: ev.improved });
      if (ev.improved) {
        best = { a: ev.i, b: ev.j, d: ev.d };
        bestSource = 'strip';
      }
      const a = pointById(points, ev.i);
      const b = pointById(points, ev.j);
      const dx = Math.abs(a.x - b.x);
      const dy = Math.abs(a.y - b.y);
      const straddles = a.x < midX !== b.x < midX;
      if (ev.improved) {
        push(
          'strip-compare',
          `d(${P(ev.i)}, ${P(ev.j)}) = ${fmt(ev.d)} — new best!`,
          `${P(ev.j)} lies in ${P(ev.i)}'s window: d = √(${fmt(dx)}² + ${fmt(dy)}²) = ${fmt(ev.d)}, ` +
            `which beats our best so far, ${fmt(prevBestD)}. ` +
            (straddles
              ? `And it straddles the line — one point on each side. This is exactly the pair the two recursive calls could never have seen.`
              : `New closest pair candidate.`),
        );
      } else {
        push(
          'strip-compare',
          `d(${P(ev.i)}, ${P(ev.j)}) = ${fmt(ev.d)} — keep ${fmt(prevBestD)}`,
          `d(${P(ev.i)}, ${P(ev.j)}) = √(${fmt(dx)}² + ${fmt(dy)}²) = ${fmt(ev.d)} ≥ ${fmt(prevBestD)} — no improvement. ` +
            `But the check was necessary: ${P(ev.j)} sits inside the 2δ × δ window above which any improving partner must hide, ` +
            `so it could have been closer.`,
        );
      }
    } else {
      active = ev.i;
      target = ev.tooFar;
      targetTooFar = ev.tooFar !== null;
      const checks = `${ev.count} check${ev.count === 1 ? '' : 's'}`;
      const finished =
        ev.count === 0
          ? `So ${P(ev.i)} is finished without a single check.`
          : `So ${P(ev.i)} is finished after only ${checks}.`;
      push(
        'strip-advance',
        `${P(ev.i)} done (${checks})`,
        ev.tooFar !== null
          ? `${P(ev.tooFar)} is next in y order after ${P(ev.i)}, but its vertical gap alone is already ≥ δ — ` +
            `and every later strip point is farther still. ${finished} ` +
            `This early exit is not luck: the packing argument ("Why the strip works", below the player) ` +
            `guarantees no strip point ever needs more than 7.`
          : `No strip points remain after ${P(ev.i)} — it is finished after ${checks}. ` +
            `Each strip point looks only forward in y order, and never at more than 7 others.`,
      );
    }
  }

  active = null;
  target = null;
  targetTooFar = false;
  scanIndex = null;
  best = tree.best;
  bestSource = tree.source === 'base' ? null : tree.source;
  push(
    'done',
    `Done: d(${pairLabel(tree.best)}) = ${fmt(tree.best.d)}`,
    (tree.source === 'strip'
      ? `The closest pair is ${pairLabel(tree.best)} at distance ${fmt(tree.best.d)} — it straddles the dividing line, ` +
        `found only in the strip. "Solve both halves and take the better" would have missed it; ` +
        `the strip check is what makes the divide-and-conquer honest. `
      : `The closest pair is ${pairLabel(tree.best)} at distance ${fmt(tree.best.d)}, found inside the ` +
        `${tree.source} half. The strip produced nothing better this time — but only after checking it do we know that. `) +
      `Cost check: each level splits (O(1) thanks to the x-sort), partitions the y-list, filters the strip and scans it ` +
      `with ≤ 7 checks per point — all linear. So T(n) = 2·T(n/2) + O(n) = O(n log n).`,
  );

  return steps;
}
