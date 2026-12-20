export type TraceEventType =
  | "assignment"
  | "mutation"
  | "loop"
  | "line"
  | "call"
  | "return"
  | "expression"
  | "exception";

export type VariableValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | VariableValue[]
  | { [key: string]: VariableValue };

export type VariablesMap = Record<string, VariableValue>;

export interface TreeSnapshotRoot {
  variable: string;
  rootId: string;
  isParameter: boolean;
}

export interface TreeSnapshotNode {
  id: string;
  value: VariableValue;
}

export interface TreeSnapshotEdge {
  id: string;
  from: string;
  to: string;
  label: "left" | "right";
}

export interface TreeSnapshot {
  roots: TreeSnapshotRoot[];
  nodes: TreeSnapshotNode[];
  edges: TreeSnapshotEdge[];
}

export interface TraceStep {
  step: number;
  event: TraceEventType;
  line: number;
  expression: string;
  function: string;
  call_depth: number;
  variables: VariablesMap;
  changedVariables: string[];
  target?: string | null;
  return_value?: unknown;
  treeSnapshot?: TreeSnapshot;
}
