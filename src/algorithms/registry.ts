import type { AnyAlgorithm } from '../types';
import { dijkstra } from './dijkstra';
import { daisy } from './daisy';

export const algorithms: AnyAlgorithm[] = [dijkstra, daisy];
