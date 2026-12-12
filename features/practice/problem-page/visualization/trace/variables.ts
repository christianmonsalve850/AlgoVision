import type { VariableValue, VariablesMap } from "@/lib/trace-types";

export function getDisplayVariables(
  variables: VariablesMap | null | undefined,
): [string, VariableValue][] {
  if (!variables) return [];
  return Object.entries(variables).filter(
    ([key]) => key !== "self" && !key.startsWith("__"),
  ) as [string, VariableValue][];
}

export function formatValue(value: VariableValue): string {
  if (value === null) return "null";
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

export function getTypeLabel(value: VariableValue): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}
