import type { AlgorithmDefinition } from '../../types';
import {
  createClosestPairSteps,
  curatedPoints,
  interestingPoints,
  type ClosestPairState,
} from './trace';
import { ClosestPairView } from './ClosestPairView';
import { ClosestPairNotes } from './ClosestPairNotes';

// First trace uses the curated point set (its closest pair straddles the
// dividing line, so the strip stage visibly matters — the whole point);
// "New example" then serves random sets.
let usedCuratedPoints = false;

export const closestPair: AlgorithmDefinition<ClosestPairState> = {
  id: 'closest-pair',
  name: 'Closest Pair of Points',
  tags: ['divide-and-conquer', 'geometry', 'recursion'],
  summary:
    'Finds the two closest of n points in the plane in O(n log n): split by a vertical line, ' +
    'solve both halves recursively, then check only a narrow strip around the line — ' +
    'at most 7 comparisons per strip point.',
  complexity: {
    time: 'O(n log n)',
    space: 'O(n)',
    notes:
      'T(n) = 2T(n/2) + O(n). Points are sorted by x and y once up front; ' +
      'sorting inside every call would give O(n log² n).',
  },
  createSteps: () => {
    const points = usedCuratedPoints ? interestingPoints() : curatedPoints();
    usedCuratedPoints = true;
    return createClosestPairSteps(points);
  },
  supportsRegenerate: true,
  View: ClosestPairView,
  Notes: ClosestPairNotes,
};
