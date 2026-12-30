import type { TraceStep } from "@/lib/trace-types";
import type { AccessEvent } from "../../../../access-events/types";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getWriteTarget(expression: string): { name: string; valueExpression: string } | null {
  const loop = /^\s*for\s+([A-Za-z_]\w*)\s+in\s+(.+)$/.exec(expression);
  if (loop) return { name: loop[1], valueExpression: loop[2] };
  const assignment = /^\s*([A-Za-z_]\w*)\s*=(?!=)\s*(.+)$/.exec(expression);
  return assignment
    ? { name: assignment[1], valueExpression: assignment[2] }
    : null;
}

export function extractGraphAccessEvents(step: TraceStep): AccessEvent[] {
  const snapshot = step.graphSnapshot;
  const expression = step.expression ?? "";
  if (!snapshot || !expression) return [];

  const rootsByName = new Map<string, typeof snapshot.roots>();
  for (const root of snapshot.roots) {
    if (root.variable === "return") continue;
    const roots = rootsByName.get(root.variable) ?? [];
    roots.push(root);
    rootsByName.set(root.variable, roots);
  }

  const events: AccessEvent[] = [];
  const seen = new Set<string>();
  const writeTarget = getWriteTarget(expression);
  for (const [name, roots] of rootsByName) {
    const escapedName = escapeRegExp(name);
    if (!new RegExp(`\\b${escapedName}\\b`).test(expression)) continue;
    if (
      writeTarget?.name === name &&
      !new RegExp(`\\b${escapeRegExp(name)}\\b`).test(writeTarget.valueExpression)
    ) {
      continue;
    }
    const nodeIds = roots
      .filter((root) => root.isActive)
      .map((root) => root.rootId);
    if (nodeIds.length === 0) continue;
    for (const nodeId of nodeIds) {
      const key = `node:${name}:${nodeId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      events.push({
        structure: { name, kind: "graph" },
        operation: "read",
        location: { kind: "node", nodeId },
      });
    }

    if (!new RegExp(`\\b${escapedName}\\s*\\.\\s*neighbors\\b`).test(expression)) {
      continue;
    }
    for (const nodeId of nodeIds) {
      const incidentEdges = snapshot.edges.filter((edge) =>
        snapshot.directed
          ? edge.from === nodeId
          : edge.from === nodeId || edge.to === nodeId,
      );
      for (const edge of incidentEdges) {
        const key = `edge:${edge.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        events.push({
          structure: { name, kind: "graph" },
          operation: "read",
          location: { kind: "edge", edgeId: edge.id },
        });
      }
    }
  }

  return events;
}
