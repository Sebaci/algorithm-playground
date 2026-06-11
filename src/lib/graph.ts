export type NodeId = string;

export interface GraphNode {
  id: NodeId;
  /** Layout coordinates inside the view's SVG viewBox. */
  x: number;
  y: number;
}

export interface GraphEdge {
  from: NodeId;
  to: NodeId;
  weight: number;
}

export interface WeightedGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  /** Undirected graphs treat every edge as two-way. */
  directed: boolean;
}

export function neighbors(
  graph: WeightedGraph,
  id: NodeId,
): { node: NodeId; weight: number; edge: GraphEdge }[] {
  const out: { node: NodeId; weight: number; edge: GraphEdge }[] = [];
  for (const edge of graph.edges) {
    if (edge.from === id) out.push({ node: edge.to, weight: edge.weight, edge });
    else if (!graph.directed && edge.to === id) out.push({ node: edge.from, weight: edge.weight, edge });
  }
  return out;
}

export function edgeKey(edge: GraphEdge): string {
  return `${edge.from}→${edge.to}`;
}
