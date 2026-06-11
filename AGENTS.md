# Algorithm Playground — agent guide

Educational site that visualizes and explains algorithms step by step.
Deployed to GitHub Pages at `https://sebaci.github.io/algorithm-playground/` via
GitHub Actions on every push to `main`.

## Stack

- Vite + React + TypeScript (strict). Plain CSS with custom properties — no CSS framework.
- No drawing library: graphs/grids are hand-rolled SVG components. Keep it that way
  unless a concrete need appears.
- Tests: Vitest (`npm test`). Build: `npm run build` (runs `tsc -b` first — must stay clean).
- Hash-based routing (`#/algorithm-id`) so deep links work on GitHub Pages.
- Vite `base` is `/algorithm-playground/` — don't use absolute URLs in code.

## Architecture

The core contract lives in `src/types.ts`:

- An **algorithm** = metadata (id, name, tags, summary, complexity) +
  `createSteps(input)` returning a **precomputed array of immutable step snapshots** +
  a React `View` component rendering one snapshot.
- Every step carries a student-facing `description` answering "why is this happening?".
  This is the heart of the project — never ship a step with a mechanical description
  ("set d=5") when a causal one is possible ("d(C) becomes 5 because the path through B…").
- The generic `Player` (`src/components/Player.tsx`) owns playback: space = run/pause,
  ←/→ = step, Home/End = jump. Algorithm views are pure functions of the current step.
- Algorithms register themselves in `src/algorithms/registry.ts`; the sidebar, search
  and tag filtering derive from that registry.
- Pure algorithm logic (step generation, data structures) is separated from React views
  so it can be unit-tested without DOM. Reusable data structures go in `src/lib/`.

## Conventions

- Tags describe what the algorithm operates on / its paradigm
  (e.g. `graph`, `shortest-path`, `greedy`, `priority-queue`, `dynamic-programming`, `grid`).
  No hierarchical categories.
- Theme: light/dark/system via `data-theme` on `<html>` + CSS custom properties in
  `src/styles/theme.css`. New components must only use the custom properties, never
  hard-coded colors.
- Each algorithm gets a directory `src/algorithms/<id>/` containing trace logic,
  view, and any algorithm-specific notes/proof components.
- Tests live next to what they test as `*.test.ts`. Every data structure and every
  algorithm's step generation must have tests (correctness vs. brute force where feasible).

## Versioning & license

- MIT license. Version `0.x`: bump **minor** when an algorithm is added,
  **patch** for fixes/UI work. Keep `package.json` version in sync with reality.

## Definition of done for a change

`npm test` passes, `npm run build` passes, and for UI work the page was actually
looked at (dev server / screenshot), not just compiled.
