import type { ComponentType } from 'react';

export interface Complexity {
  time: string;
  space: string;
  notes?: string;
}

/**
 * One moment of an algorithm's execution. `state` must be a self-contained
 * immutable snapshot — views render a step without looking at neighbours.
 */
export interface AlgorithmStep<S> {
  state: S;
  /** Student-facing explanation of *why* this step happens, not just what. */
  description: string;
  /** Short label for the step counter, e.g. "Relax B → E". */
  title: string;
}

export interface AlgorithmViewProps<S> {
  step: AlgorithmStep<S>;
  index: number;
  steps: AlgorithmStep<S>[];
}

export interface AlgorithmDefinition<S = unknown> {
  id: string;
  name: string;
  /** Paradigm / data-structure tags, e.g. "graph", "dynamic-programming". */
  tags: string[];
  summary: string;
  complexity: Complexity;
  /** Build the full precomputed trace for a (possibly fresh) example input. */
  createSteps: () => AlgorithmStep<S>[];
  /** Show a "New example" button that calls createSteps() again. */
  supportsRegenerate?: boolean;
  View: ComponentType<AlgorithmViewProps<S>>;
  /** Optional deep-dive below the player, e.g. an interactive proof of correctness. */
  Notes?: ComponentType<AlgorithmViewProps<S>>;
}

/** Type-erased registry entry; pages re-associate S through the definition itself. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyAlgorithm = AlgorithmDefinition<any>;
