import type { AlgorithmViewProps } from '../../types';
import type { GraphEdge, NodeId } from '../../lib/graph';
import { GraphView } from '../../components/GraphView';
import { sampleGraph } from './sampleGraph';
import type { DijkstraState } from './trace';

const fmt = (d: number | undefined) => (d === undefined || d === Infinity ? '∞' : String(d));

function sameEdge(edge: GraphEdge, from: NodeId, to: NodeId): boolean {
  return (edge.from === from && edge.to === to) || (edge.from === to && edge.to === from);
}

export function DijkstraView({ step }: AlgorithmViewProps<DijkstraState>) {
  const s = step.state;
  const queued = new Set(s.queue.filter((q) => !q.stale).map((q) => q.node));
  const frozenSet = new Set(s.frozen);

  const nodeClass = (id: NodeId) => {
    if (id === s.current) return 'current';
    if (frozenSet.has(id)) return 'frozen';
    if (queued.has(id)) return 'queued';
    return 'unvisited';
  };

  const edgeClass = (edge: GraphEdge) => {
    const classes: string[] = [];
    if (s.relax && sameEdge(edge, s.relax.from, s.relax.to))
      classes.push('relaxing', s.relax.improved ? 'improved' : 'kept');
    // Edges of the current shortest-path tree (prev pointers).
    for (const [node, p] of Object.entries(s.prev)) {
      if (p !== null && sameEdge(edge, p, node)) classes.push('tree');
    }
    return classes.join(' ');
  };

  return (
    <div className="dijkstra-view">
      <div className="panel viz-panel">
        <GraphView
          graph={sampleGraph}
          viewBox="0 0 720 440"
          nodeClass={nodeClass}
          nodeBadge={(id) => `d=${fmt(s.dist[id])}`}
          edgeClass={edgeClass}
        />
        <div className="legend">
          <span><i className="swatch node-frozen" /> frozen (final)</span>
          <span><i className="swatch node-current" /> current</span>
          <span><i className="swatch node-queued" /> in queue</span>
          <span><i className="swatch node-unvisited" /> undiscovered</span>
          <span><i className="swatch edge-tree" /> best-known path (prev)</span>
          <span><i className="swatch edge-relaxing" /> edge being relaxed</span>
        </div>
      </div>

      <div className="side-panels">
        <section className="panel">
          <h3>Priority queue</h3>
          {s.queue.length === 0 ? (
            <p className="muted">empty</p>
          ) : (
            <ol className="queue-list">
              {s.queue.map((q, i) => (
                <li key={`${q.node}-${q.key}-${i}`} className={q.stale ? 'stale' : i === 0 ? 'head' : ''}>
                  ({q.node}, {q.key}){q.stale && <em> stale</em>}
                  {!q.stale && i === 0 && <em> next</em>}
                </li>
              ))}
            </ol>
          )}
          <p className="hint">
            Sorted by distance key. <em>Stale</em> entries were superseded by a better path and are
            skipped when popped.
          </p>
        </section>

        <section className="panel">
          <h3>Frozen (in order)</h3>
          {s.frozen.length === 0 ? (
            <p className="muted">none yet</p>
          ) : (
            <div className="frozen-list">
              {s.frozen.map((id) => (
                <span key={id} className="chip frozen-chip">
                  {id}&thinsp;·&thinsp;{fmt(s.dist[id])}
                </span>
              ))}
            </div>
          )}
          <p className="hint">Distances of frozen nodes never change — note they freeze in increasing order.</p>
        </section>

        <section className="panel">
          <h3>Distances</h3>
          <table className="dist-table">
            <thead>
              <tr><th>node</th><th>d</th><th>prev</th></tr>
            </thead>
            <tbody>
              {sampleGraph.nodes.map((n) => (
                <tr
                  key={n.id}
                  className={
                    s.relax && s.relax.to === n.id && s.relax.improved
                      ? 'just-updated'
                      : frozenSet.has(n.id)
                        ? 'row-frozen'
                        : ''
                  }
                >
                  <td>{n.id}</td>
                  <td>{fmt(s.dist[n.id])}</td>
                  <td>{s.prev[n.id] ?? '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
