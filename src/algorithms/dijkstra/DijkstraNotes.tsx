import type { AlgorithmViewProps } from '../../types';
import type { DijkstraState } from './trace';

/**
 * Interactive proof of correctness: the general argument is always available,
 * and whenever the player sits on a "freeze" step, the invariant is
 * instantiated with the concrete numbers on screen.
 */
export function DijkstraNotes({ step }: AlgorithmViewProps<DijkstraState>) {
  const s = step.state;
  const isFreeze = s.phase === 'freeze' && s.current !== null;
  const u = s.current;
  const k = isFreeze && u !== null ? s.dist[u] : undefined;
  const remaining = s.queue.filter((q) => !q.stale).map((q) => q.key);
  const minRemaining = remaining.length > 0 ? Math.min(...remaining) : null;

  return (
    <section className="panel notes">
      <h2>Why is this correct?</h2>
      <p className="invariant">
        <strong>Invariant:</strong> whenever a node is frozen, its recorded distance is the true
        shortest distance from the source. The algorithm is correct because every node eventually
        freezes — so it all rests on this one claim.
      </p>

      {isFreeze && u !== null && u !== s.source ? (
        <div className="proof-live">
          <h3>The argument, with the numbers currently on screen</h3>
          <p>
            We just froze <strong>{u}</strong> with d({u}) = <strong>{k}</strong>. Suppose, for
            contradiction, that some shorter path P to {u} exists. P starts at {s.source}, inside
            the frozen region, and ends at {u}, outside it (until just now) — so somewhere P crosses
            the boundary for the first time: it takes an edge from a frozen node x to a non-frozen
            node y.
          </p>
          <ul>
            <li>
              Because x is frozen, every edge out of x has already been relaxed — so y sits in the
              queue with key ≤ d(x) + w(x,y) ≤ length of P up to y.
            </li>
            <li>
              Because the queue gave us {u} as its <em>minimum</em>, y's key is ≥ {k}
              {minRemaining !== null && (
                <> (right now the smallest remaining key is {minRemaining} ≥ {k})</>
              )}
              .
            </li>
            <li>
              Edge weights are non-negative, so the rest of P, from y onward, cannot subtract
              anything.
            </li>
          </ul>
          <p>
            Chaining these: length(P) ≥ (length up to y) ≥ key(y) ≥ {k} = d({u}). So P is not
            shorter after all — contradiction. d({u}) = {k} is truly optimal.
          </p>
        </div>
      ) : (
        <p className="hint">
          ▶ Step through the animation — each time a node freezes, the proof below is replayed here
          with the concrete numbers of that moment.
        </p>
      )}

      <details>
        <summary>The general proof (induction over freezes)</summary>
        <ol>
          <li>
            <strong>Base.</strong> The first frozen node is the source with d = 0. With
            non-negative weights no path is shorter than 0.
          </li>
          <li>
            <strong>Step.</strong> Assume all previously frozen nodes have correct distances.
            Let u be the node now extracted with the minimum key k. Any path P from the source to u
            must leave the frozen region somewhere — say its first node outside is y, entered from a
            frozen x.
          </li>
          <li>
            The prefix of P up to y costs at least true-d(x) + w(x,y). Since x froze with the
            correct distance (induction hypothesis) and the edge x→y was relaxed at that moment,
            y is queued with key(y) ≤ d(x) + w(x,y) ≤ cost of P's prefix.
          </li>
          <li>
            u was the queue minimum, so key(y) ≥ k; and the suffix of P after y is ≥ 0 because no
            edge is negative. Hence length(P) ≥ key(y) ≥ k. Every path to u is at least k, so
            freezing u at k is correct.
          </li>
        </ol>
      </details>

      <details>
        <summary>Where non-negativity is essential (a counterexample)</summary>
        <p>
          Take three nodes: A→B with weight 2, A→C with weight 5, C→B with weight −4. Dijkstra pops
          B first (key 2) and freezes d(B) = 2. But the path A→C→B costs 5 + (−4) = 1. The frozen
          claim — "later discoveries can only be longer" — broke down exactly at step 3 above: a
          negative edge let the path get <em>cheaper</em> after leaving the frozen region. For
          graphs with negative weights you need Bellman–Ford instead.
        </p>
      </details>
    </section>
  );
}
