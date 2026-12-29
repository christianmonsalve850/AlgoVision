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
  frameId?: string;
  isActive?: boolean;
}

export interface TreeSnapshotNode {
  id: string;
  value: VariableValue;
  isNew?: boolean;
}

export interface TreeSnapshotFrame {
  id: string;
  function: string;
  arguments: string;
  isActive: boolean;
  isReturning: boolean;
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
  frames?: TreeSnapshotFrame[];
}

export interface GraphSnapshotRoot {
  variable: string;
  rootId: string;
  isParameter: boolean;
  frameId?: string;
  isActive?: boolean;
}

export interface GraphSnapshotNode {
  id: string;
  label?: string;
  value?: VariableValue;
  isNew?: boolean;
}

export interface GraphSnapshotEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
  weight?: number;
}

export interface GraphSnapshot {
  directed: boolean;
  roots: GraphSnapshotRoot[];
  nodes: GraphSnapshotNode[];
  edges: GraphSnapshotEdge[];
  frames?: TreeSnapshotFrame[];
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
  graphSnapshot?: GraphSnapshot;
}
