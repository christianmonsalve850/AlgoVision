import type { TraceStep } from "@/lib/trace-types";
import type { AccessEvent } from "../../../../access-events/types";
import { readDelimited } from "../../expressions/delimiters";
import { inferAccessOperation } from "../../expressions/access-operation";

const IDENTIFIER = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

export function extractArrayAccessEvents(step: TraceStep, name: string): AccessEvent[] {
  const expression = step.expression ?? "";
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`\\b${escapedName}\\s*\\[`, "g");
  const events: AccessEvent[] = [];
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(expression)) !== null) {
    const openIndex = match.index + match[0].lastIndexOf("[");
    const group = readDelimited(expression, openIndex);
    if (!group) continue;
    const indexExpression = group.content.trim();
    const index = /^\d+$/.test(indexExpression)
      ? Number(indexExpression)
      : step.variables?.[indexExpression];
    if (typeof index !== "number" || Number.isNaN(index)) continue;
    const pointerName = IDENTIFIER.test(indexExpression) ? indexExpression : undefined;
    events.push({
      structure: { name, kind: "array" },
      operation: inferAccessOperation(expression, match.index, group.end),
      location: { kind: "index", index },
      ...(pointerName ? { pointerName } : {}),
    });
    pattern.lastIndex = group.end;
  }
  return events;
}
