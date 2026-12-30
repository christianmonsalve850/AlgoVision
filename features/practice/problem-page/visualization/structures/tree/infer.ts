import type { TraceStep, TreeSnapshot } from "@/lib/trace-types";
import type { AccessEvent } from "../../access-events/types";
import type { PointerColor, TreePointer } from "../../types";
import type { TreeVisualizerConfig } from "../../registry/types";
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

function getTreePointers(snapshot: TreeSnapshot): TreePointer[] {
  return snapshot.roots
    .filter((root) => root.isActive && root.variable !== "return")
    .map(({ variable, rootId }) => ({
      name: variable,
      nodeId: rootId,
      color: colorForVariable(variable),
    }));
}

function getTreeAccessHighlights(snapshot: TreeSnapshot, events: AccessEvent[]) {
  const nodeIds = new Set(snapshot.nodes.map((node) => node.id));
  const edgeIds = new Set(snapshot.edges.map((edge) => edge.id));
  const highlightedNodeIds = new Set<string>();
  const highlightedEdgeIds = new Set<string>();

  for (const event of events) {
    if (event.structure.kind !== "tree") continue;
    if (event.location.kind === "node" && nodeIds.has(event.location.nodeId)) {
      highlightedNodeIds.add(event.location.nodeId);
    } else if (event.location.kind === "edge" && edgeIds.has(event.location.edgeId)) {
      highlightedEdgeIds.add(event.location.edgeId);
    }
  }

  return {
    highlightedNodeIds: [...highlightedNodeIds],
    highlightedEdgeIds: [...highlightedEdgeIds],
  };
}

function getTreeGroupName(
  variable: string,
  rootId: string,
  snapshot: TreeSnapshot,
) {
  if (variable === "return") {
    const aliasedRoot = snapshot.roots.find(
      (root) => root.variable !== "return" && root.rootId === rootId,
    );
    if (aliasedRoot) return aliasedRoot.variable;
    if (snapshot.roots.some((root) => root.variable === "merged")) return "merged";
    return "tree";
  }
  return variable;
}

function getReachableNodeIds(rootIds: string[], snapshot: TreeSnapshot) {
  const edgesBySource = new Map<string, string[]>();
  for (const edge of snapshot.edges) {
    const targets = edgesBySource.get(edge.from) ?? [];
    targets.push(edge.to);
    edgesBySource.set(edge.from, targets);
  }

  const reachable = new Set<string>();
  const pending = [...rootIds];
  while (pending.length > 0) {
    const nodeId = pending.pop();
    if (!nodeId || reachable.has(nodeId)) continue;
    reachable.add(nodeId);
    pending.push(...(edgesBySource.get(nodeId) ?? []));
  }
  return reachable;
}

function splitTreeSnapshot(
  snapshot: TreeSnapshot,
  rootIds: string[],
): TreeSnapshot {
  const nodeIds = getReachableNodeIds(rootIds, snapshot);
  return {
    roots: snapshot.roots.filter((root) => nodeIds.has(root.rootId)),
    nodes: snapshot.nodes.filter((node) => nodeIds.has(node.id)),
    edges: snapshot.edges.filter(
      (edge) => nodeIds.has(edge.from) && nodeIds.has(edge.to),
    ),
    frames: snapshot.frames,
  };
}

export function inferTreeVisualizers(
  step: TraceStep,
  events: AccessEvent[],
): TreeVisualizerConfig[] {
  const snapshot = step.treeSnapshot;
  if (!snapshot || snapshot.nodes.length === 0) return [];

  const nodeIds = new Set(snapshot.nodes.map((node) => node.id));
  const rootIdsByGroup = new Map<string, string[]>();
  for (const root of snapshot.roots) {
    if (!nodeIds.has(root.rootId)) continue;
    const name = getTreeGroupName(root.variable, root.rootId, snapshot);
    const rootIds = rootIdsByGroup.get(name) ?? [];
    if (!rootIds.includes(root.rootId)) rootIds.push(root.rootId);
    rootIdsByGroup.set(name, rootIds);
  }

  return [...rootIdsByGroup].map(([name, rootIds]) => {
    const treeSnapshot = splitTreeSnapshot(snapshot, rootIds);
    const highlights = getTreeAccessHighlights(treeSnapshot, events);
    return {
      name,
      type: "tree",
      props: {
        snapshot: treeSnapshot,
        pointers: getTreePointers(treeSnapshot),
        ...highlights,
      },
    };
  });
}

export const treeInterpreter: StructureInterpreter<TreeVisualizerConfig> = {
  kind: "tree",
  infer: inferTreeVisualizers,
};
