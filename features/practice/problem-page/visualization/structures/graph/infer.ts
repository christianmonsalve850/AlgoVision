import type { GraphSnapshot, TraceStep } from "@/lib/trace-types";
import type { AccessEvent } from "../../access-events/types";
import type { GraphVisualizerConfig } from "../../registry/types";
import type { GraphPointer, PointerColor } from "../../types";
import { isGraphNodeVariable } from "../../trace/variables";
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

function getGraphPointers(snapshot: GraphSnapshot): GraphPointer[] {
  const pointers = snapshot.roots.filter(
    (root) => root.isActive && root.variable !== "return",
  );
  return pointers.map(({ variable, rootId }) => ({
    name: variable,
    nodeId: rootId,
    color: colorForVariable(variable),
  }));
}

function getGraphGroupName(
  variable: string,
  rootId: string,
  snapshot: GraphSnapshot,
) {
  if (variable === "return") {
    const aliasedRoot = snapshot.roots.find(
      (root) => root.variable !== "return" && root.rootId === rootId,
    );
    return aliasedRoot?.variable ?? "graph";
  }
  return variable;
}

function getReachableNodeIds(rootIds: string[], snapshot: GraphSnapshot) {
  const neighborsByNodeId = new Map<string, string[]>();
  for (const edge of snapshot.edges) {
    const fromNeighbors = neighborsByNodeId.get(edge.from) ?? [];
    fromNeighbors.push(edge.to);
    neighborsByNodeId.set(edge.from, fromNeighbors);
    if (!snapshot.directed) {
      const toNeighbors = neighborsByNodeId.get(edge.to) ?? [];
      toNeighbors.push(edge.from);
      neighborsByNodeId.set(edge.to, toNeighbors);
    }
  }

  const reachable = new Set<string>();
  const pending = [...rootIds];
  while (pending.length > 0) {
    const nodeId = pending.pop();
    if (!nodeId || reachable.has(nodeId)) continue;
    reachable.add(nodeId);
    pending.push(...(neighborsByNodeId.get(nodeId) ?? []));
  }
  return reachable;
}

function splitGraphSnapshot(
  snapshot: GraphSnapshot,
  rootIds: string[],
): GraphSnapshot {
  const nodeIds = getReachableNodeIds(rootIds, snapshot);
  return {
    directed: snapshot.directed,
    roots: snapshot.roots.filter((root) => nodeIds.has(root.rootId)),
    nodes: snapshot.nodes.filter((node) => nodeIds.has(node.id)),
    edges: snapshot.edges.filter(
      (edge) => nodeIds.has(edge.from) && nodeIds.has(edge.to),
    ),
    frames: snapshot.frames,
  };
}

export function inferGraphVisualizers(
  step: TraceStep,
  events: AccessEvent[],
): GraphVisualizerConfig[] {
  const snapshot = step.graphSnapshot;
  if (!snapshot) return [];
  if (snapshot.nodes.length === 0) return [];

  const graphRoots = snapshot.roots.filter(
    (root) =>
      root.variable === "return" ||
      !Object.hasOwn(step.variables, root.variable) ||
      isGraphNodeVariable(step, root.variable),
  );
  const renderableSnapshot = { ...snapshot, roots: graphRoots };
  const nodeIds = new Set(snapshot.nodes.map((node) => node.id));
  const rootIdsByGroup = new Map<string, string[]>();
  for (const root of graphRoots) {
    if (!nodeIds.has(root.rootId)) continue;
    const name = getGraphGroupName(root.variable, root.rootId, renderableSnapshot);
    const rootIds = rootIdsByGroup.get(name) ?? [];
    if (!rootIds.includes(root.rootId)) rootIds.push(root.rootId);
    rootIdsByGroup.set(name, rootIds);
  }

  return [...rootIdsByGroup].map(([name, rootIds]) => {
    const graphSnapshot = splitGraphSnapshot(renderableSnapshot, rootIds);
    const graphNodeIds = new Set(graphSnapshot.nodes.map((node) => node.id));
    const graphEdgeIds = new Set(graphSnapshot.edges.map((edge) => edge.id));
    const edgesById = new Map(graphSnapshot.edges.map((edge) => [edge.id, edge]));
    const highlightedNodeIds = new Set<string>();
    const highlightedEdgeIds = new Set<string>();
    for (const event of events) {
      if (event.structure.kind !== "graph") continue;
      if (event.location.kind === "node" && graphNodeIds.has(event.location.nodeId)) {
        highlightedNodeIds.add(event.location.nodeId);
      } else if (
        event.location.kind === "edge" &&
        graphEdgeIds.has(event.location.edgeId)
      ) {
        highlightedEdgeIds.add(event.location.edgeId);
        const edge = edgesById.get(event.location.edgeId);
        if (edge) {
          highlightedNodeIds.add(edge.from);
          highlightedNodeIds.add(edge.to);
        }
      }
    }

    return {
      name,
      type: "graph",
      props: {
        directed: graphSnapshot.directed,
        nodes: graphSnapshot.nodes,
        edges: graphSnapshot.edges,
        highlightedNodeIds: [...highlightedNodeIds],
        highlightedEdgeIds: [...highlightedEdgeIds],
        pointers: getGraphPointers(graphSnapshot),
      },
    };
  });
}

export const graphInterpreter: StructureInterpreter<GraphVisualizerConfig> = {
  kind: "graph",
  infer: inferGraphVisualizers,
};
