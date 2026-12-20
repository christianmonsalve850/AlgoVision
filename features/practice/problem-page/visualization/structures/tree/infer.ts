import type { TraceStep, TreeSnapshot } from "@/lib/trace-types";
import type { PointerColor, TreePointer } from "../../types";
import type { TreeVisualizerConfig } from "../../registry/types";

const POINTER_COLORS: PointerColor[] = [
  "purple",
  "emerald",
  "amber",
  "rose",
  "cyan",
];

const TREE_ACCESS_PATTERN = /\b([A-Za-z_]\w*)((?:\.(?:left|right|val))+)/g;

function colorForVariable(name: string): PointerColor {
  let hash = 0;
  for (let index = 0; index < name.length; index += 1) {
    hash = (hash * 31 + name.charCodeAt(index)) | 0;
  }
  return POINTER_COLORS[Math.abs(hash) % POINTER_COLORS.length];
}

function getTreePointers(snapshot: TreeSnapshot): TreePointer[] {
  return snapshot.roots.map(({ variable, rootId }) => ({
    name: variable,
    nodeId: rootId,
    color: colorForVariable(variable),
  }));
}

function getTreeAccessHighlights(step: TraceStep, snapshot: TreeSnapshot) {
  const rootIdsByVariable = new Map(
    snapshot.roots.map(({ variable, rootId }) => [variable, rootId]),
  );
  const edgesBySourceAndLabel = new Map(
    snapshot.edges.map((edge) => [`${edge.from}:${edge.label}`, edge]),
  );
  const highlightedNodeIds = new Set<string>();
  const highlightedEdgeIds = new Set<string>();

  for (const match of step.expression.matchAll(TREE_ACCESS_PATTERN)) {
    let nodeId = rootIdsByVariable.get(match[1]);
    if (!nodeId) continue;

    const fields = match[2].slice(1).split(".");
    for (const field of fields) {
      if (field === "val") {
        highlightedNodeIds.add(nodeId);
        continue;
      }

      const edge = edgesBySourceAndLabel.get(`${nodeId}:${field}`);
      if (!edge) {
        highlightedNodeIds.add(nodeId);
        break;
      }
      highlightedEdgeIds.add(edge.id);
      nodeId = edge.to;
    }
  }

  return {
    highlightedNodeIds: [...highlightedNodeIds],
    highlightedEdgeIds: [...highlightedEdgeIds],
  };
}

function getReachableNodeIds(rootId: string, snapshot: TreeSnapshot) {
  const edgesBySource = new Map<string, string[]>();
  for (const edge of snapshot.edges) {
    const targets = edgesBySource.get(edge.from) ?? [];
    targets.push(edge.to);
    edgesBySource.set(edge.from, targets);
  }

  const reachable = new Set<string>();
  const pending = [rootId];
  while (pending.length > 0) {
    const nodeId = pending.pop();
    if (!nodeId || reachable.has(nodeId)) continue;
    reachable.add(nodeId);
    pending.push(...(edgesBySource.get(nodeId) ?? []));
  }
  return reachable;
}

function splitTreeSnapshot(snapshot: TreeSnapshot, rootId: string): TreeSnapshot {
  const nodeIds = getReachableNodeIds(rootId, snapshot);
  return {
    roots: snapshot.roots.filter((root) => nodeIds.has(root.rootId)),
    nodes: snapshot.nodes.filter((node) => nodeIds.has(node.id)),
    edges: snapshot.edges.filter(
      (edge) => nodeIds.has(edge.from) && nodeIds.has(edge.to),
    ),
  };
}

function getTreeInstances(snapshot: TreeSnapshot) {
  const nodeIds = new Set(snapshot.nodes.map((node) => node.id));
  const parameterRoots = snapshot.roots
    .filter((root) => root.isParameter && nodeIds.has(root.rootId))
    .map((root) => ({ rootId: root.rootId, name: root.variable }));
  const parameterRootIds = new Set(parameterRoots.map((root) => root.rootId));
  const incomingNodeIds = new Set(snapshot.edges.map((edge) => edge.to));
  const independentRoots = snapshot.nodes
    .filter(
      (node) =>
        !incomingNodeIds.has(node.id) && !parameterRootIds.has(node.id),
    )
    .map((node) => ({
      rootId: node.id,
      name:
        snapshot.roots.find((root) => root.rootId === node.id)?.variable ??
        `tree-${parameterRoots.length + 1}`,
    }));

  const instances = [...parameterRoots, ...independentRoots];
  if (instances.length > 0 || snapshot.nodes.length === 0) return instances;

  const fallbackRoot = snapshot.nodes.find(
    (node) => !incomingNodeIds.has(node.id),
  ) ?? snapshot.nodes[0];
  return [{ rootId: fallbackRoot.id, name: "tree" }];
}

export function inferTreeVisualizers(step: TraceStep): TreeVisualizerConfig[] {
  const snapshot = step.treeSnapshot;
  if (!snapshot) return [];

  return getTreeInstances(snapshot).map(({ rootId, name }) => {
    const treeSnapshot = splitTreeSnapshot(snapshot, rootId);
    const highlights = getTreeAccessHighlights(step, treeSnapshot);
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
