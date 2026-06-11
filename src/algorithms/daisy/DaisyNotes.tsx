import type { AlgorithmViewProps } from '../../types';
import type { DaisyState } from './trace';

export function DaisyNotes(_props: AlgorithmViewProps<DaisyState>) {
  return (
    <section className="panel notes">
      <h2>Why does dynamic programming work here?</h2>
      <p>
        The key property is <strong>optimal substructure</strong>: if the best walk that ends at
        cell (i, j) passes through some cell (i−1, k) just before, then its first i−1 rows must be
        a <em>best</em> walk ending at (i−1, k) — otherwise we could swap in a better prefix and eat
        more daisies, contradicting optimality. So the best total at (i, j) depends only on the
        best totals of its three possible predecessors, which is exactly the recurrence.
      </p>
      <p>
        This works because the cow only ever moves <em>down</em>: the cells form a directed acyclic
        graph, so by the time we compute row i, every value in row i−1 is final. Compare this with
        Dijkstra, where no such convenient order exists and the priority queue has to discover one.
      </p>
      <details>
        <summary>Why greedy fails</summary>
        <p>
          "Always step onto the richest neighbouring cell" can be a trap: a juicy cell may lead
          into a poor region while a modest neighbour opens the way to a field of daisies. The
          default example grid is built so that the greedy walk strictly underperforms the optimum —
          try following the biggest numbers by eye and compare with the path the cow actually takes.
        </p>
      </details>
      <details>
        <summary>Doing it with less memory</summary>
        <p>
          Only the previous row is read when computing row i, so two rows of memory — O(C) — suffice
          to find the best <em>total</em>. Reconstructing the actual path, as the visualization
          does, needs the whole table (or re-running the computation backwards).
        </p>
      </details>
    </section>
  );
}
