import type { ReactNode } from "react";
import type { TreeSnapshot, VariableValue } from "@/lib/trace-types";
import type {
  ArrayPointer,
  HashMapPointer,
  Pointer,
  TreePointer,
} from "../types";

export type VisualizerType = "array" | "hashmap" | "tree" | "graph" | "unknown";

export interface ArrayVisualizerConfig {
  name: string;
  type: "array";
  props: {
    data: number[];
    pointers?: ArrayPointer[];
    keepPointers?: boolean;
    highlightedIndices?: number[];
    maxBarHeight?: number;
  };
}

export interface HashMapVisualizerConfig {
  name: string;
  type: "hashmap";
  props: {
    entries: Array<{ key: string; value: VariableValue }>;
    pointers?: HashMapPointer[];
    keepPointers?: boolean;
    highlightedKeys?: string[];
  };
}

export interface TreeVisualizerConfig {
  name: string;
  type: "tree";
  props: {
    snapshot: TreeSnapshot;
    pointers: TreePointer[];
    highlightedNodeIds: string[];
    highlightedEdgeIds: string[];
  };
}

export interface GraphVisualizerConfig {
  name: string;
  type: "graph";
  props: {
    nodes?: Array<{ id: string; label?: string }>;
    edges?: Array<{ from: string; to: string }>;
    highlightedNodes?: string[];
    pointers?: Pointer[];
  };
}

export interface UnknownVisualizerConfig {
  name: string;
  type: "unknown";
  props: { message: string };
}

export type VisualizerConfig =
  | ArrayVisualizerConfig
  | HashMapVisualizerConfig
  | TreeVisualizerConfig
  | GraphVisualizerConfig
  | UnknownVisualizerConfig;

export interface RenderedVisualizer {
  name: string;
  type: VisualizerType;
  visualization: ReactNode;
}
