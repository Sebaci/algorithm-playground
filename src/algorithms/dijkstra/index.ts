import type { AlgorithmDefinition } from '../../types';
import { createDijkstraSteps, type DijkstraState } from './trace';
import { sampleGraph, sampleSource } from './sampleGraph';
import { DijkstraView } from './DijkstraView';
import { DijkstraNotes } from './DijkstraNotes';

export const dijkstra: AlgorithmDefinition<DijkstraState> = {
  id: 'dijkstra',
  name: "Dijkstra's Shortest Paths",
  tags: ['graph', 'shortest-path', 'greedy', 'priority-queue'],
  summary:
    'Finds the shortest path from a source to every node in a graph with non-negative edge ' +
    'weights, by repeatedly freezing the closest not-yet-finalized node.',
  complexity: {
    time: 'O((V + E) log V)',
    space: 'O(V + E)',
    notes:
      'With a binary heap and lazy deletion, as visualized here. A Fibonacci heap gives O(E + V log V).',
  },
  createSteps: () => createDijkstraSteps(sampleGraph, sampleSource),
  View: DijkstraView,
  Notes: DijkstraNotes,
};
