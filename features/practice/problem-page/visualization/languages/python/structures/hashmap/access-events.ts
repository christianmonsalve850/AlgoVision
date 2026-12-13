import type { TraceStep, VariablesMap } from "@/lib/trace-types";
import type { AccessEvent } from "../../../../access-events/types";
import { findTopLevelAssignment, findTopLevelColon, readDelimited, splitArguments } from "../../expressions/delimiters";
import { decodeStringLiteral, parseNumericLiteral } from "../../expressions/literals";
import { resolvePythonValue } from "../../expressions/resolve-value";
import { inferAccessOperation } from "../../expressions/access-operation";

function resolveKey(expression: string, variables: VariablesMap): { key: string; pointerName?: string } | null {
  const source = expression.trim();
  if (!source) return null;
  const stringValue = decodeStringLiteral(source);
  if (stringValue !== null) return { key: stringValue };
  const numberValue = parseNumericLiteral(source);
  if (numberValue !== null) return { key: String(numberValue) };
  const value = resolvePythonValue(source, variables);
  if (typeof value !== "string" && typeof value !== "number") return null;
  return { key: String(value), pointerName: source };
}

export function extractHashMapAccessEvents(step: TraceStep, name: string): AccessEvent[] {
  const expression = step.expression ?? "";
  const variables = step.variables ?? {};
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const events: AccessEvent[] = [];
  const addKey = (
    source: string,
    operation: AccessEvent["operation"] = "read",
    accessStart?: number,
    accessEnd?: number,
  ) => {
    const resolved = resolveKey(source, variables);
    if (!resolved) return;
    events.push({
      structure: { name, kind: "hashmap" },
      operation: accessStart === undefined || accessEnd === undefined
        ? operation
        : inferAccessOperation(expression, accessStart, accessEnd),
      location: { kind: "key", key: resolved.key },
      ...(resolved.pointerName ? { pointerName: resolved.pointerName } : {}),
    });
  };

  const accessPattern = new RegExp(`\\b${escapedName}\\b\\s*(\\[|\\.\\s*get\\s*\\()`, "g");
  let match: RegExpExecArray | null;
  while ((match = accessPattern.exec(expression)) !== null) {
    const opener = match.index + match[0].lastIndexOf(match[1].startsWith("[") ? "[" : "(");
    if (match[1].startsWith("[")) {
      const access = readDelimited(expression, opener);
      if (access) addKey(access.content, "read", match.index, access.end);
    } else {
      const call = readDelimited(expression, opener);
      const args = call ? splitArguments(call.content) : [];
      if (args.length) addKey(args[0], "read", match.index, call?.end ?? opener + 1);
    }
  }

  const classGetPattern = /\bdict\s*\.\s*get\s*\(/g;
  while ((match = classGetPattern.exec(expression)) !== null) {
    const openIndex = match.index + match[0].lastIndexOf("(");
    const call = readDelimited(expression, openIndex);
    const args = call ? splitArguments(call.content) : [];
    if (args.length >= 2 && args[0].trim() === name) addKey(args[1]);
  }

  const containsPattern = new RegExp(
    `(?:^|\\b(?:if|elif|while)\\s+)(.+?)\\s+in\\s+${escapedName}\\b`,
  );
  const containsMatch = containsPattern.exec(expression);
  if (containsMatch) {
    const keyExpression = containsMatch[1].trim().replace(/^not\s+/, "");
    addKey(keyExpression, "contains");
  }

  const constructorPattern = new RegExp(`\\b${escapedName}\\b\\s*=\\s*dict\\s*\\(`);
  const constructor = constructorPattern.exec(expression);
  if (constructor) {
    const openIndex = constructor.index + constructor[0].lastIndexOf("(");
    const call = readDelimited(expression, openIndex);
    const args = call ? splitArguments(call.content) : [];
    args.forEach((argument, argumentIndex) => {
      const assignment = findTopLevelAssignment(argument);
      if (assignment >= 0) {
        const key = argument.slice(0, assignment).trim();
        if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key)) addKey(`'${key}'`, "construct");
        return;
      }
      const source = argument.trim();
      const value = resolvePythonValue(source, variables);
      if (value !== null && typeof value === "object" && !Array.isArray(value)) {
        Object.keys(value).forEach((key) => addKey(JSON.stringify(key), "construct"));
      } else if (source.startsWith("{") && source.endsWith("}")) {
        const literal = readDelimited(source, 0);
        if (literal) {
          splitArguments(literal.content).forEach((pair) => {
            const separator = findTopLevelColon(pair);
            if (separator >= 0) addKey(pair.slice(0, separator), "construct");
          });
        }
      } else if (argumentIndex === 0 && source.startsWith("[") && source.endsWith("]")) {
        const list = readDelimited(source, 0);
        if (list) {
          splitArguments(list.content).forEach((pair) => {
            const tuple = pair.trim();
            if (!tuple.startsWith("(") || !tuple.endsWith(")")) return;
            const tupleGroup = readDelimited(tuple, 0);
            const first = tupleGroup ? splitArguments(tupleGroup.content)[0] : undefined;
            if (first) addKey(first, "construct");
          });
        }
      }
    });
  }
  return events;
}
