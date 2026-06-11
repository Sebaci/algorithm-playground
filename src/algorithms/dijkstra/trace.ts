import { MinHeap } from '../../lib/minheap';
import { neighbors, type NodeId, type WeightedGraph } from '../../lib/graph';
import type { AlgorithmStep } from '../../types';

export type DijkstraPhase = 'init' | 'extract' | 'stale' | 'freeze' | 'relax' | 'done';

export interface QueueEntry {
  node: NodeId;
  /** The distance estimate at the time this entry was pushed. */
  key: number;
  /** Outdated entry: the node was frozen via a better entry; popping it is a no-op. */
  stale: boolean;
}

export interface RelaxInfo {
  from: NodeId;
  to: NodeId;
  weight: number;
  /** Candidate distance dist(from) + weight. */
  alt: number;
  /** dist(to) before this relaxation (Infinity if undiscovered). */
  old: number;
  improved: boolean;
  /** Neighbour already frozen — its distance is final, nothing to do. */
  targetFrozen: boolean;
}

export interface DijkstraState {
  phase: DijkstraPhase;
  source: NodeId;
  dist: Record<NodeId, number>;
  prev: Record<NodeId, NodeId | null>;
  /** Nodes whose distance is final, in freeze order. */
  frozen: NodeId[];
  /** Queue snapshot sorted by key (the real heap order is an implementation detail). */
  queue: QueueEntry[];
  /** Node currently being processed (extracted but relaxations possibly pending). */
  current: NodeId | null;
  relax: RelaxInfo | null;
}

const fmt = (d: number) => (d === Infinity ? '∞' : String(d));

export function createDijkstraSteps(
  graph: WeightedGraph,
  source: NodeId,
): AlgorithmStep<DijkstraState>[] {
  const steps: AlgorithmStep<DijkstraState>[] = [];
  const dist: Record<NodeId, number> = {};
  const prev: Record<NodeId, NodeId | null> = {};
  for (const n of graph.nodes) {
    dist[n.id] = Infinity;
    prev[n.id] = null;
  }
  dist[source] = 0;
  const distOf = (id: NodeId): number => dist[id] ?? Infinity;

  const frozen: NodeId[] = [];
  const frozenSet = new Set<NodeId>();
  const heap = new MinHeap<{ node: NodeId; key: number }>(
    (a, b) => a.key - b.key || a.node.localeCompare(b.node),
  );
  heap.push({ node: source, key: 0 });

  const snapshot = (
    phase: DijkstraPhase,
    current: NodeId | null,
    relax: RelaxInfo | null,
  ): DijkstraState => ({
    phase,
    source,
    dist: { ...dist },
    prev: { ...prev },
    frozen: [...frozen],
    queue: heap
      .toArray()
      .map((e) => ({ node: e.node, key: e.key, stale: frozenSet.has(e.node) }))
      .sort((a, b) => a.key - b.key || a.node.localeCompare(b.node)),
    current,
    relax,
  });

  steps.push({
    title: 'Start',
    description:
      `We are looking for the shortest path from ${source} to every other node. ` +
      `Initially we only know d(${source}) = 0 — the path that goes nowhere. Every other node gets d = ∞, ` +
      `meaning "no path found yet". The priority queue starts with the single entry (${source}, 0).`,
    state: snapshot('init', null, null),
  });

  while (heap.size > 0) {
    const entry = heap.pop();
    if (!entry) break;

    if (frozenSet.has(entry.node)) {
      steps.push({
        title: `Skip stale (${entry.node}, ${entry.key})`,
        description:
          `The queue hands us (${entry.node}, ${entry.key}), but ${entry.node} is already frozen with ` +
          `d(${entry.node}) = ${fmt(distOf(entry.node))}. This entry is a leftover from before we found the better path — ` +
          `we never delete from the heap when a distance improves, we just push a new entry and skip outdated ones here. ` +
          `That is cheaper than searching the heap, and harmless.`,
        state: snapshot('stale', null, null),
      });
      continue;
    }

    const u = entry.node;
    const queuedBelow = heap
      .toArray()
      .filter((e) => !frozenSet.has(e.node))
      .map((e) => e.key);
    const othersNote =
      queuedBelow.length > 0
        ? `every other queued candidate has key ≥ ${Math.min(...queuedBelow)}`
        : 'the queue holds no other candidates';
    steps.push({
      title: `Extract min: ${u}`,
      description:
        `The smallest key in the queue is (${u}, ${entry.key}) — among all paths we have discovered so far ` +
        `that end just outside the frozen region, the one reaching ${u} is the shortest (${othersNote}).`,
      state: snapshot('extract', u, null),
    });

    frozen.push(u);
    frozenSet.add(u);
    steps.push({
      title: `Freeze ${u} at ${entry.key}`,
      description:
        u === source
          ? `d(${source}) = 0 is trivially final: edge weights are non-negative, so no path can have negative length.`
          : `d(${u}) = ${entry.key} is now final — ${u} is frozen. Why can nothing shorter appear later? ` +
            `Any other path from ${source} to ${u} must at some point step out of the frozen region, and the first node it ` +
            `reaches outside is in the queue with key ≥ ${entry.key}. Since no edge weight is negative, the rest of that ` +
            `path can only add more. So every alternative is already at least as long. (This argument is the heart of the ` +
            `correctness proof — see "Why is this correct?" below.)`,
      state: snapshot('freeze', u, null),
    });

    for (const { node: v, weight } of neighbors(graph, u)) {
      const alt = distOf(u) + weight;
      const old = distOf(v);

      if (frozenSet.has(v)) {
        steps.push({
          title: `Skip edge ${u}–${v}`,
          description:
            `${v} is a neighbour of ${u}, but it is already frozen: d(${v}) = ${fmt(old)} is final, ` +
            `so the candidate ${fmt(distOf(u))} + ${weight} = ${alt} cannot teach us anything new.`,
          state: snapshot('relax', u, { from: u, to: v, weight, alt, old, improved: false, targetFrozen: true }),
        });
        continue;
      }

      if (alt < old) {
        dist[v] = alt;
        prev[v] = u;
        heap.push({ node: v, key: alt });
        steps.push({
          title: `Relax ${u} → ${v}: ${fmt(old)} → ${alt}`,
          description:
            old === Infinity
              ? `First path to ${v} found! Going through ${u} costs d(${u}) + w(${u},${v}) = ${distOf(u)} + ${weight} = ${alt}. ` +
                `We record d(${v}) = ${alt}, remember that the best known way into ${v} is from ${u}, and push (${v}, ${alt}) onto the queue.`
              : `Going through ${u} reaches ${v} in d(${u}) + w(${u},${v}) = ${distOf(u)} + ${weight} = ${alt}, ` +
                `which beats the previous best ${fmt(old)}. So we update d(${v}) = ${alt}, reroute prev(${v}) to ${u}, and push ` +
                `(${v}, ${alt}). The old entry (${v}, ${fmt(old)}) stays in the queue but is now stale.`,
          state: snapshot('relax', u, { from: u, to: v, weight, alt, old, improved: true, targetFrozen: false }),
        });
      } else {
        steps.push({
          title: `Relax ${u} → ${v}: keep ${fmt(old)}`,
          description:
            `Going through ${u} would reach ${v} in d(${u}) + w(${u},${v}) = ${distOf(u)} + ${weight} = ${alt}, ` +
            `but we already know a way in ${fmt(old)}${alt === old ? ' — a tie, so switching gains nothing' : ''}. ` +
            `d(${v}) stays ${fmt(old)}.`,
          state: snapshot('relax', u, { from: u, to: v, weight, alt, old, improved: false, targetFrozen: false }),
        });
      }
    }
  }

  const unreachable = graph.nodes.filter((n) => distOf(n.id) === Infinity).map((n) => n.id);
  steps.push({
    title: 'Done',
    description:
      `The queue is empty, so every reachable node is frozen and its distance is final. ` +
      `Following the prev pointers backwards from any node spells out an actual shortest path to it — ` +
      `together they form the shortest-path tree (highlighted edges).` +
      (unreachable.length > 0 ? ` Nodes ${unreachable.join(', ')} were never reached: no path exists.` : ''),
    state: snapshot('done', null, null),
  });

  return steps;
}
