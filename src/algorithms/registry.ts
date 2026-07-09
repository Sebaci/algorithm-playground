import type { AnyAlgorithm } from '../types';
import { dijkstra } from './dijkstra';
import { daisy } from './daisy';
import { closestPair } from './closest-pair';

export const algorithms: AnyAlgorithm[] = [dijkstra, daisy, closestPair];
