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

export function isGraphNodeVariable(
  step: Pick<TraceStep, "graphSnapshot" | "variables">,
  name: string,
): boolean {
  return isSerializedGraphNode(step.variables[name]);
}

export function isSerializedCallable(value: VariableValue): boolean {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    value.__type__ === "callable"
  );
}

export function getDisplayVariables(
  variables: VariablesMap | null | undefined,
): [string, VariableValue][] {
  if (!variables) return [];
  return Object.entries(variables).filter(
    ([key, value]) =>
      key !== "self" && !key.startsWith("__") && !isSerializedCallable(value),
  ) as [string, VariableValue][];
}

export function formatValue(value: VariableValue): string {
  if (value === null) return "null";
  if (typeof value === "object") {
    if (isSerializedTreeNode(value)) {
      const nodeValue = value.data?.val;
      return nodeValue === undefined
        ? "TreeNode"
        : `TreeNode(${formatValue(nodeValue)})`;
    }
    if (isSerializedGraphNode(value)) {
      const nodeValue = value.data?.val;
      return nodeValue === undefined
        ? "Node"
        : `Node(${formatValue(nodeValue)})`;
    }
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
  if (isSerializedTreeNode(value)) return "Tree";
  return typeof value;
}

function isSerializedTreeNode(
  value: VariableValue,
): value is { __class__: "TreeNode"; data?: { val?: VariableValue } } {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    value.__class__ === "TreeNode"
  );
}

function isSerializedGraphNode(
  value: VariableValue,
): value is { __class__: "GraphNode"; data?: { val?: VariableValue } } {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    value.__class__ === "GraphNode"
  );
}
