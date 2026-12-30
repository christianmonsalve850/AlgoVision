import React from "react";
import { ArrayVisualizer } from "../components/visualizers/array-visualizer";
import { GraphVisualizer } from "../components/visualizers/graph-visualizer";
import { HashTableVisualizer } from "../components/visualizers/hash-table-visualizer";
import { TreeVisualizer } from "../components/visualizers/tree-visualizer";
import type { RenderedVisualizer } from "./types";
import type { TraceStep } from "@/lib/trace-types";
import { buildVisualizers } from "./build-visualizers";

export function renderVisualizers(
  step: TraceStep,
  arrayModes: Record<string, "cells" | "bars">,
): RenderedVisualizer[] {
  const rendered: RenderedVisualizer[] = [];
  for (const visualizer of buildVisualizers(step)) {
    if (visualizer.type === "array") {
      rendered.push({
        name: visualizer.name,
        type: visualizer.type,
        visualization: React.createElement(ArrayVisualizer, {
          ...visualizer.props,
          mode: arrayModes[visualizer.name] ?? "cells",
        }),
      });
      continue;
    }
    if (visualizer.type === "hashmap") {
      rendered.push({
        name: visualizer.name,
        type: visualizer.type,
        visualization: React.createElement(HashTableVisualizer, visualizer.props),
      });
      continue;
    }
    if (visualizer.type === "graph") {
      rendered.push({
        name: visualizer.name,
        type: visualizer.type,
        visualization: React.createElement(GraphVisualizer, visualizer.props),
      });
      continue;
    }
    if (visualizer.type === "tree") {
      rendered.push({
        name: visualizer.name,
        type: visualizer.type,
        visualization: React.createElement(TreeVisualizer, visualizer.props),
      });
    }
  }
  return rendered;
}
