import type { WeightedGraph } from '../../lib/graph';

/**
 * Hand-crafted so the trace shows every interesting situation:
 * - B is improved after being queued (4 via A, then 3 via C) → a stale entry,
 * - E likewise (8 via C, then 6 via B),
 * - F→H is a relaxation that does NOT improve anything,
 * - D, E(stale), H tie at distance 8,
 * - I is improved late (13 via H, then 12 via G).
 * Final distances from A: A0 C2 B3 E6 F7 D8 H8 G10 I12.
 */
export const sampleGraph: WeightedGraph = {
  directed: false,
  nodes: [
    { id: 'A', x: 60, y: 210 },
    { id: 'B', x: 205, y: 90 },
    { id: 'C', x: 205, y: 330 },
    { id: 'D', x: 360, y: 40 },
    { id: 'E', x: 375, y: 210 },
    { id: 'F', x: 360, y: 385 },
    { id: 'G', x: 540, y: 110 },
    { id: 'H', x: 540, y: 310 },
    { id: 'I', x: 660, y: 210 },
  ],
  edges: [
    { from: 'A', to: 'B', weight: 4 },
    { from: 'A', to: 'C', weight: 2 },
    { from: 'B', to: 'C', weight: 1 },
    { from: 'B', to: 'D', weight: 5 },
    { from: 'B', to: 'E', weight: 3 },
    { from: 'C', to: 'E', weight: 6 },
    { from: 'C', to: 'F', weight: 5 },
    { from: 'D', to: 'G', weight: 3 },
    { from: 'E', to: 'G', weight: 4 },
    { from: 'E', to: 'H', weight: 2 },
    { from: 'F', to: 'H', weight: 4 },
    { from: 'G', to: 'I', weight: 2 },
    { from: 'H', to: 'I', weight: 5 },
  ],
};

export const sampleSource = 'A';
