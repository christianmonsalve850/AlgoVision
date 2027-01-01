import type { TraceStep } from "@/lib/trace-types";
import type { AccessEvent } from "../../../../access-events/types";

const TREE_ACCESS_PATTERN = /\b([A-Za-z_]\w*)((?:\.(?:left|right|val))+)/g;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function extractTreeAccessEvents(step: TraceStep): AccessEvent[] {
  const snapshot = step.treeSnapshot;
  const expression = step.expression ?? "";
  if (!snapshot || !expression) return [];

  const rootsByVariable = new Map(
    snapshot.roots
      .filter((root) => root.isActive)
      .map((root) => [root.variable, root.rootId]),
  );
  const edgesBySourceAndLabel = new Map(
    snapshot.edges.map((edge) => [`${edge.from}:${edge.label}`, edge]),
  );
  const events: AccessEvent[] = [];
  const seen = new Set<string>();
  const addNode = (name: string, nodeId: string) => {
    const key = `node:${name}:${nodeId}`;
    if (seen.has(key)) return;
    seen.add(key);
    events.push({
      structure: { name, kind: "tree" },
      operation: "read",
      location: { kind: "node", nodeId },
    });
  };
  const addEdge = (name: string, edgeId: string) => {
    const key = `edge:${edgeId}`;
    if (seen.has(key)) return;
    seen.add(key);
    events.push({
      structure: { name, kind: "tree" },
      operation: "read",
      location: { kind: "edge", edgeId },
    });
  };

  for (const [variable, rootId] of rootsByVariable) {
    const escapedVariable = escapeRegExp(variable);
    if (new RegExp(`\\b${escapedVariable}\\b`).test(expression)) {
      addNode(variable, rootId);
    }
  }

  for (const match of expression.matchAll(TREE_ACCESS_PATTERN)) {
    let nodeId = rootsByVariable.get(match[1]);
    if (!nodeId) continue;

    const fields = match[2].slice(1).split(".");
    for (const field of fields) {
      if (field === "val") {
        addNode(match[1], nodeId);
        continue;
      }

      const edge = edgesBySourceAndLabel.get(`${nodeId}:${field}`);
      if (!edge) {
        addNode(match[1], nodeId);
        break;
      }
      addEdge(match[1], edge.id);
      nodeId = edge.to;
    }
  }

  return events;
}
