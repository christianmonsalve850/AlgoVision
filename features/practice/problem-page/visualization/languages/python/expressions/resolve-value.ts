import type { VariableValue, VariablesMap } from "@/lib/trace-types";
import { readDelimited } from "./delimiters";
import { decodeStringLiteral, parseNumericLiteral } from "./literals";

export function resolvePythonValue(
  expression: string,
  variables: VariablesMap,
  depth = 0,
): VariableValue {
  const source = expression.trim();
  if (!source || depth > 10) return undefined;

  const stringValue = decodeStringLiteral(source);
  if (stringValue !== null) return stringValue;
  const numberValue = parseNumericLiteral(source);
  if (numberValue !== null) return numberValue;
  if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(source)) return variables[source];

  if (source.startsWith("(") && source.endsWith(")")) {
    const group = readDelimited(source, 0);
    if (group?.end === source.length) {
      return resolvePythonValue(group.content, variables, depth + 1);
    }
  }

  if (source.endsWith("]")) {
    const openings: number[] = [];
    let quote: "'" | '"' | null = null;
    let escaped = false;
    let openingIndex = -1;
    for (let index = 0; index < source.length; index += 1) {
      const character = source[index];
      if (quote) {
        if (escaped) escaped = false;
        else if (character === "\\") escaped = true;
        else if (character === quote) quote = null;
      } else if (character === "'" || character === '"') quote = character;
      else if (character === "[") openings.push(index);
      else if (character === "]") openingIndex = openings.pop() ?? -1;
    }

    if (openingIndex > 0) {
      const base = resolvePythonValue(source.slice(0, openingIndex), variables, depth + 1);
      const key = resolvePythonValue(source.slice(openingIndex + 1, -1), variables, depth + 1);
      if (Array.isArray(base) && typeof key === "number") return base[key];
      if (base !== null && typeof base === "object" && !Array.isArray(base) &&
          (typeof key === "string" || typeof key === "number")) {
        return base[String(key)];
      }
    }
  }
  return undefined;
}
