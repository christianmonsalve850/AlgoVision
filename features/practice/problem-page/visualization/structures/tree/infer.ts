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

export function inferTreeVisualizer(step: TraceStep): TreeVisualizerConfig | null {
  const snapshot = step.treeSnapshot;
  if (!snapshot) return null;

  const highlights = getTreeAccessHighlights(step, snapshot);
  return {
    name: "tree",
    type: "tree",
    props: {
      snapshot,
      pointers: getTreePointers(snapshot),
      ...highlights,
    },
  };
}
