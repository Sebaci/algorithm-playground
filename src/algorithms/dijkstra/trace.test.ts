import { describe, expect, it } from 'vitest';
import { createDijkstraSteps } from './trace';
import { sampleGraph, sampleSource } from './sampleGraph';
import type { NodeId, WeightedGraph } from '../../lib/graph';

/** Reference implementation: Bellman–Ford (works regardless of visit order). */
function bellmanFord(graph: WeightedGraph, source: NodeId): Record<NodeId, number> {
  const dist: Record<NodeId, number> = {};
  for (const n of graph.nodes) dist[n.id] = Infinity;
  dist[source] = 0;
  const arcs = graph.edges.flatMap((e) =>
    graph.directed ? [e] : [e, { from: e.to, to: e.from, weight: e.weight }],
  );
  for (let i = 0; i < graph.nodes.length; i++) {
    for (const { from, to, weight } of arcs) {
      const alt = (dist[from] ?? Infinity) + weight;
      if (alt < (dist[to] ?? Infinity)) dist[to] = alt;
    }
  }
  return dist;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomGraph(rng: () => number, n: number): WeightedGraph {
  const nodes = Array.from({ length: n }, (_, i) => ({ id: `N${i}`, x: 0, y: 0 }));
  const edges = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (rng() < 0.4) edges.push({ from: `N${i}`, to: `N${j}`, weight: 1 + Math.floor(rng() * 9) });
    }
  }
  return { nodes, edges, directed: false };
}

describe('createDijkstraSteps', () => {
  const steps = createDijkstraSteps(sampleGraph, sampleSource);
  const final = steps[steps.length - 1]!.state;

  it('computes the documented distances on the sample graph', () => {
    expect(final.dist).toEqual({ A: 0, B: 3, C: 2, D: 8, E: 6, F: 7, G: 10, H: 8, I: 12 });
  });

  it('matches Bellman–Ford on random graphs (including disconnected ones)', () => {
    const rng = mulberry32(42);
    for (let trial = 0; trial < 30; trial++) {
      const graph = randomGraph(rng, 3 + Math.floor(rng() * 8));
      const trace = createDijkstraSteps(graph, 'N0');
      expect(trace[trace.length - 1]!.state.dist).toEqual(bellmanFord(graph, 'N0'));
    }
  });

  it('freezes nodes in non-decreasing distance order (the key invariant)', () => {
    const order = final.frozen.map((id) => final.dist[id] ?? Infinity);
    for (let i = 1; i < order.length; i++) expect(order[i]!).toBeGreaterThanOrEqual(order[i - 1]!);
  });

  it('prev pointers reconstruct paths of exactly the reported length', () => {
    for (const node of sampleGraph.nodes) {
      let length = 0;
      let cur: NodeId | null = node.id;
      while (cur !== null && cur !== sampleSource) {
        const p: NodeId | null = final.prev[cur] ?? null;
        expect(p).not.toBeNull();
        const edge = sampleGraph.edges.find(
          (e) => (e.from === p && e.to === cur) || (e.from === cur && e.to === p),
        );
        expect(edge).toBeDefined();
        length += edge!.weight;
        cur = p;
      }
      expect(length).toBe(final.dist[node.id]);
    }
  });

  it('shows the teachable moments: stale entries, a non-improving relaxation', () => {
    expect(steps.some((s) => s.state.phase === 'stale')).toBe(true);
    expect(steps.some((s) => s.state.relax && !s.state.relax.improved && !s.state.relax.targetFrozen)).toBe(true);
  });

  it('marks superseded queue entries as stale once the node is frozen', () => {
    const afterBFrozen = steps.find((s) => s.state.phase === 'freeze' && s.state.current === 'B')!;
    expect(afterBFrozen.state.queue.find((q) => q.node === 'B' && q.key === 4)?.stale).toBe(true);
  });

  it('produces isolated snapshots with non-empty explanations', () => {
    for (const step of steps) {
      expect(step.title.length).toBeGreaterThan(0);
      expect(step.description.length).toBeGreaterThan(0);
    }
    const mid = steps[Math.floor(steps.length / 2)]!;
    const before = structuredClone(steps[1]!.state);
    mid.state.dist['A'] = 999;
    mid.state.frozen.push('X');
    expect(steps[1]!.state).toEqual(before);
    mid.state.dist['A'] = 0;
    mid.state.frozen.pop();
  });
});
