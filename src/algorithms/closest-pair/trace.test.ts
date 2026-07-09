import { describe, expect, it } from 'vitest';
import {
  DEFAULT_N,
  MIN_SEP,
  assignIds,
  createClosestPairSteps,
  curatedPoints,
  generatePoints,
  mulberry32,
  pointById,
  solveClosestPair,
  type CallNode,
  type Pt,
} from './trace';

function bruteDist(points: readonly Pt[]): number {
  let best = Infinity;
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const a = points[i];
      const b = points[j];
      if (!a || !b) continue;
      best = Math.min(best, Math.hypot(a.x - b.x, a.y - b.y));
    }
  }
  return best;
}

function walk(node: CallNode, fn: (n: CallNode) => void): void {
  fn(node);
  if (node.left) walk(node.left, fn);
  if (node.right) walk(node.right, fn);
}

/** Arbitrary integer points on a small grid — duplicates and x-ties included. */
function messyPoints(n: number, rng: () => number): Pt[] {
  return assignIds(
    Array.from({ length: n }, () => ({
      x: Math.round(rng() * 120),
      y: Math.round(rng() * 90),
    })),
  );
}

describe('solveClosestPair', () => {
  it('matches brute force on well-separated random instances', () => {
    const rng = mulberry32(1);
    for (let t = 0; t < 80; t++) {
      const n = 2 + Math.floor(rng() * 50);
      const pts = generatePoints(n, rng);
      const root = solveClosestPair(pts);
      expect(root.best.d).toBeCloseTo(bruteDist(pts), 9);
    }
  });

  it('matches brute force on messy instances (x-ties, duplicate points)', () => {
    const rng = mulberry32(2);
    for (let t = 0; t < 120; t++) {
      const n = 2 + Math.floor(rng() * 40);
      const pts = messyPoints(n, rng);
      const root = solveClosestPair(pts);
      expect(root.best.d).toBeCloseTo(bruteDist(pts), 9);
    }
  });

  it('reports a real pair: the distance matches its own endpoints', () => {
    const rng = mulberry32(3);
    for (let t = 0; t < 30; t++) {
      const pts = generatePoints(2 + Math.floor(rng() * 40), rng);
      const { a, b, d } = solveClosestPair(pts).best;
      const pa = pointById(pts, a);
      const pb = pointById(pts, b);
      expect(d).toBeCloseTo(Math.hypot(pa.x - pb.x, pa.y - pb.y), 9);
    }
  });

  it('never compares a strip point with more than 7 others, at any node', () => {
    const rng = mulberry32(4);
    for (let t = 0; t < 40; t++) {
      const n = 4 + Math.floor(rng() * 76);
      const pts = messyPoints(n, rng);
      walk(solveClosestPair(pts), (node) => {
        const perAnchor = new Map<number, number>();
        for (const ev of node.scan) {
          if (ev.kind === 'compare') {
            perAnchor.set(ev.i, (perAnchor.get(ev.i) ?? 0) + 1);
          }
        }
        for (const [anchor, count] of perAnchor) {
          expect(count, `anchor ${anchor} in node [${node.ids.join(',')}]`).toBeLessThanOrEqual(7);
        }
        for (const ev of node.scan) {
          if (ev.kind === 'advance') expect(ev.count).toBeLessThanOrEqual(7);
        }
      });
    }
  });

  it('keeps every strip in ascending y order and within 2δ of the line', () => {
    const rng = mulberry32(5);
    for (let t = 0; t < 25; t++) {
      const pts = generatePoints(6 + Math.floor(rng() * 40), rng);
      walk(solveClosestPair(pts), (node) => {
        if (node.base || node.strip === null || node.midX === null || node.delta === null) return;
        const ys = node.strip.map((id) => pointById(pts, id).y);
        for (let i = 1; i < ys.length; i++) {
          expect(ys[i]).toBeGreaterThanOrEqual(ys[i - 1] ?? Infinity);
        }
        for (const id of node.strip) {
          expect(Math.abs(pointById(pts, id).x - node.midX)).toBeLessThan(node.delta);
        }
      });
    }
  });

  it("solves every sub-call correctly for that call's own points", () => {
    const rng = mulberry32(6);
    for (let t = 0; t < 10; t++) {
      const pts = generatePoints(20 + Math.floor(rng() * 20), rng);
      walk(solveClosestPair(pts), (node) => {
        const sub = node.ids.map((id) => pointById(pts, id));
        expect(node.best.d).toBeCloseTo(bruteDist(sub), 9);
      });
    }
  });
});

describe('generatePoints', () => {
  it('produces n points, min-separated, with ids 1..n in x order', () => {
    const pts = generatePoints(DEFAULT_N, mulberry32(7));
    expect(pts).toHaveLength(DEFAULT_N);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      expect(p?.id).toBe(i + 1);
      for (let j = i + 1; j < pts.length; j++) {
        const q = pts[j];
        if (!p || !q) continue;
        expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThanOrEqual(MIN_SEP);
        expect(q.x).toBeGreaterThan(p.x);
      }
    }
  });
});

describe('curated example', () => {
  it('shows the crucial case: the winner straddles the line, found in the strip', () => {
    const pts = curatedPoints();
    expect(pts).toHaveLength(DEFAULT_N);
    const root = solveClosestPair(pts);
    expect(root.base).toBe(false);
    expect(root.source).toBe('strip');
    expect(root.strip?.length).toBeGreaterThanOrEqual(4);
    expect(root.strip?.length).toBeLessThanOrEqual(8);
    // A decisive improvement over δ, so the "new best" moment reads clearly.
    expect(root.delta ?? 0).toBeGreaterThanOrEqual(root.best.d + 2);
    // The winning pair really does straddle the dividing line.
    const a = pointById(pts, root.best.a);
    const b = pointById(pts, root.best.b);
    expect(a.x < (root.midX ?? 0)).not.toBe(b.x < (root.midX ?? 0));
  });
});

describe('createClosestPairSteps', () => {
  it('builds a full trace: init → preprocessing → divide → conquer → strip → done', () => {
    const steps = createClosestPairSteps(curatedPoints());
    const phases = steps.map((s) => s.state.phase);
    expect(phases[0]).toBe('init');
    expect(phases).toContain('sort-x');
    expect(phases).toContain('sort-y');
    expect(phases).toContain('divide');
    expect(phases).toContain('solve-left');
    expect(phases).toContain('solve-right');
    expect(phases).toContain('strip-build');
    expect(phases).toContain('strip-compare');
    expect(phases[phases.length - 1]).toBe('done');
  });

  it('ends with the brute-force answer and never exceeds 7 checks per anchor', () => {
    const rng = mulberry32(8);
    for (let t = 0; t < 10; t++) {
      const pts = generatePoints(DEFAULT_N, rng);
      const steps = createClosestPairSteps(pts);
      const last = steps[steps.length - 1];
      expect(last?.state.best?.d).toBeCloseTo(bruteDist(pts), 9);

      const perAnchor = new Map<number, number>();
      for (const step of steps) {
        if (step.state.phase !== 'strip-compare') continue;
        const { active } = step.state;
        if (active !== null) perAnchor.set(active, (perAnchor.get(active) ?? 0) + 1);
      }
      for (const count of perAnchor.values()) expect(count).toBeLessThanOrEqual(7);
    }
  });

  it('handles tiny inputs without a divide phase', () => {
    const pts = assignIds([
      { x: 0, y: 0 },
      { x: 10, y: 5 },
      { x: 4, y: 20 },
    ]);
    const steps = createClosestPairSteps(pts);
    const last = steps[steps.length - 1];
    expect(last?.state.phase).toBe('done');
    expect(last?.state.best?.d).toBeCloseTo(bruteDist(pts), 9);
  });

  it('keeps δ and the strip fixed once set (snapshots are self-contained)', () => {
    const steps = createClosestPairSteps(curatedPoints());
    let delta: number | null = null;
    let strip: string | null = null;
    for (const step of steps) {
      if (step.state.delta !== null) {
        if (delta === null) delta = step.state.delta;
        expect(step.state.delta).toBe(delta);
      }
      if (step.state.strip !== null) {
        if (strip === null) strip = step.state.strip.join(',');
        expect(step.state.strip.join(',')).toBe(strip);
      }
    }
  });
});
