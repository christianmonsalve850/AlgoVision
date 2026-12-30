import type { TraceStep } from "@/lib/trace-types";
import type { AccessEvent } from "../../access-events/types";
import type { GraphVisualizerConfig } from "../../registry/types";
import type { GraphPointer, PointerColor } from "../../types";
import type { StructureInterpreter } from "../interpreter";

const POINTER_COLORS: PointerColor[] = [
  "purple",
  "emerald",
  "amber",
  "rose",
  "cyan",
];

function colorForVariable(name: string): PointerColor {
  let hash = 0;
  for (let index = 0; index < name.length; index += 1) {
    hash = (hash * 31 + name.charCodeAt(index)) | 0;
  }
  return POINTER_COLORS[Math.abs(hash) % POINTER_COLORS.length];
}

function getGraphPointers(step: TraceStep): GraphPointer[] {
  const pointers = step.graphSnapshot?.roots.filter(
    (root) => root.isActive && root.variable !== "return",
  ) ?? [];
  return pointers.map(({ variable, rootId }) => ({
    name: variable,
    nodeId: rootId,
    color: colorForVariable(variable),
  }));
}

export function inferGraphVisualizers(
  step: TraceStep,
  events: AccessEvent[],
): GraphVisualizerConfig[] {
  const snapshot = step.graphSnapshot;
  if (!snapshot) return [];

  const nodeIds = new Set(snapshot.nodes.map((node) => node.id));
  const edgeIds = new Set(snapshot.edges.map((edge) => edge.id));
  const edgesById = new Map(snapshot.edges.map((edge) => [edge.id, edge]));
  const highlightedNodeIds = new Set<string>();
  const highlightedEdgeIds = new Set<string>();
  for (const event of events) {
    if (event.structure.kind !== "graph") continue;
    if (event.location.kind === "node" && nodeIds.has(event.location.nodeId)) {
      highlightedNodeIds.add(event.location.nodeId);
    } else if (event.location.kind === "edge" && edgeIds.has(event.location.edgeId)) {
      highlightedEdgeIds.add(event.location.edgeId);
      const edge = edgesById.get(event.location.edgeId);
      if (edge) {
        highlightedNodeIds.add(edge.from);
        highlightedNodeIds.add(edge.to);
      }
    }
  }

  return [
    {
      name: "graph",
      type: "graph",
      props: {
        directed: snapshot.directed,
        nodes: snapshot.nodes,
        edges: snapshot.edges,
        highlightedNodeIds: [...highlightedNodeIds],
        highlightedEdgeIds: [...highlightedEdgeIds],
        pointers: getGraphPointers(step),
      },
    },
  ];
}

export const graphInterpreter: StructureInterpreter<GraphVisualizerConfig> = {
  kind: "graph",
  infer: inferGraphVisualizers,
};
