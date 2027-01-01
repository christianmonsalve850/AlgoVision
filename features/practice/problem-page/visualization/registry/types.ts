import type { ReactNode } from "react";
import type { GraphSnapshot, TreeSnapshot, VariableValue } from "@/lib/trace-types";
import type {
  ArrayPointer,
  GraphPointer,
  HashMapPointer,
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
    directed?: boolean;
    nodes?: GraphSnapshot["nodes"];
    edges?: GraphSnapshot["edges"];
    highlightedNodeIds?: string[];
    highlightedEdgeIds?: string[];
    pointers?: GraphPointer[];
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
