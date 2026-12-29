import type { TraceStep, VariableValue, VariablesMap } from "@/lib/trace-types";

export function isTreeNodeVariable(
  step: Pick<TraceStep, "treeSnapshot" | "variables">,
  name: string,
): boolean {
  const value = step.variables[name];
  const isSerializedTreeNode =
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    value.__class__ === "TreeNode";

  return (
    (step.treeSnapshot?.roots.some((root) => root.variable === name) ?? false) ||
    isSerializedTreeNode
  );
}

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
