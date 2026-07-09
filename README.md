# Algorithm Playground

Interactive, step-by-step visualizations and explanations of classic algorithms —
built for the moment a student asks *"but why does that work?"*.

**Live:** https://sebaci.github.io/algorithm-playground/

## Algorithms

- **Dijkstra's Shortest Paths** — graph view, live priority queue with stale entries,
  frozen set, and an interactive proof of correctness that instantiates the invariant
  with the numbers currently on screen.
- **Daisy Trail (Heaviest Grid Path)** — a cow 🐄 descends a grid eating daisies 🌼;
  dynamic programming (maximum-weight falling path) computes the best route, then the
  cow walks it.
- **Closest Pair of Points** — divide and conquer in O(n log n): the top-level call is
  animated in detail (median split, strip scan with the ≤ 7-comparison window), the
  recursive halves collapse to their results, and a recursion explorer lets you descend
  into any sub-call and back. Includes the 2δ × δ packing-argument diagram.

## Controls

| Key | Action |
| --- | --- |
| <kbd>Space</kbd> | run / pause |
| <kbd>←</kbd> / <kbd>→</kbd> | step back / forward |
| <kbd>Home</kbd> / <kbd>End</kbd> | jump to start / end |

## Development

```sh
npm install
npm run dev      # local dev server
npm test         # vitest
npm run build    # typecheck + production build
```

Pushing to `main` builds, tests, and deploys to GitHub Pages automatically
(`.github/workflows/deploy.yml`).

Architecture and contribution conventions are documented in [AGENTS.md](AGENTS.md);
the short version: an algorithm is metadata + a function producing precomputed
immutable step snapshots (each with a student-facing "why" explanation) + a React
view, registered in `src/algorithms/registry.ts`.

## Versioning

`0.x` — minor bump when an algorithm is added, patch for fixes and UI work.

## License

[MIT](LICENSE)
