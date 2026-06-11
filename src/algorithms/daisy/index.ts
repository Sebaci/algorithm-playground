import type { AlgorithmDefinition } from '../../types';
import { createDaisySteps, exampleGrid, randomGrid, type DaisyState } from './trace';
import { DaisyView } from './DaisyView';
import { DaisyNotes } from './DaisyNotes';

// First trace uses the curated grid (its optimum defeats the greedy strategy,
// which is the whole point); "New example" then serves random grids.
let usedCuratedGrid = false;

export const daisy: AlgorithmDefinition<DaisyState> = {
  id: 'daisy-trail',
  name: 'Daisy Trail (Heaviest Grid Path)',
  tags: ['dynamic-programming', 'grid', 'path'],
  summary:
    'A cow descends a grid eating daisies, moving to one of three cells below at each step. ' +
    'Dynamic programming finds the most daisies it can eat — the maximum-weight falling path.',
  complexity: {
    time: 'O(R · C)',
    space: 'O(R · C)',
    notes: 'O(C) space suffices for the optimum value alone; the full table enables path reconstruction.',
  },
  createSteps: () => {
    const grid = usedCuratedGrid ? randomGrid(6, 7) : exampleGrid;
    usedCuratedGrid = true;
    return createDaisySteps(grid);
  },
  supportsRegenerate: true,
  View: DaisyView,
  Notes: DaisyNotes,
};
