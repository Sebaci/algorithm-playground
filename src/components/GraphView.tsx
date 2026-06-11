import type { GraphEdge, NodeId, WeightedGraph } from '../lib/graph';
import { edgeKey } from '../lib/graph';

export interface GraphViewProps {
  graph: WeightedGraph;
  viewBox: string;
  /** Extra class for a node: e.g. "frozen", "current", "queued". */
  nodeClass?: (id: NodeId) => string;
  /** Small badge under a node, e.g. its current distance. */
  nodeBadge?: (id: NodeId) => string | null;
  /** Extra class for an edge: e.g. "tree", "relaxing improved". */
  edgeClass?: (edge: GraphEdge) => string;
}

const NODE_R = 21;

export function GraphView({ graph, viewBox, nodeClass, nodeBadge, edgeClass }: GraphViewProps) {
  return (
    <svg className="graph-view" viewBox={viewBox} role="img" aria-label="Graph visualization">
      <g>
        {graph.edges.map((edge) => {
          const a = graph.nodes.find((n) => n.id === edge.from)!;
          const b = graph.nodes.find((n) => n.id === edge.to)!;
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          return (
            <g key={edgeKey(edge)} className={`edge ${edgeClass?.(edge) ?? ''}`}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
              <text className="edge-weight" x={mx} y={my - 7} textAnchor="middle">
                {edge.weight}
              </text>
            </g>
          );
        })}
      </g>
      <g>
        {graph.nodes.map((node) => {
          const badge = nodeBadge?.(node.id) ?? null;
          return (
            <g key={node.id} className={`node ${nodeClass?.(node.id) ?? ''}`}>
              <circle cx={node.x} cy={node.y} r={NODE_R} />
              <text className="node-id" x={node.x} y={node.y + 5} textAnchor="middle">
                {node.id}
              </text>
              {badge !== null && (
                <text className="node-badge" x={node.x} y={node.y + NODE_R + 17} textAnchor="middle">
                  {badge}
                </text>
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
