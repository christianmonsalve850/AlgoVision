import type { TraceStep } from "@/lib/trace-types";
import { pythonAdapter } from "../languages/python";
import { arrayInterpreter } from "../structures/array/infer";
import { hashMapInterpreter } from "../structures/hashmap/infer";
import type { VisualizerConfig } from "./types";

export function buildVisualizers(step: TraceStep): VisualizerConfig[] {
  const events = pythonAdapter.extractAccessEvents(step);
  const visualizers: VisualizerConfig[] = [
    ...arrayInterpreter.infer(step, events),
    ...hashMapInterpreter.infer(step, events),
  ];
  const displayVars = Object.entries(step.variables ?? {}).filter(
    ([key]) => key !== "self" && !key.startsWith("__"),
  );
  const expression = (step.expression ?? "").toLowerCase();

  if (/\b(root|left|right|parent|child|node|tree)\b/.test(expression)) {
    visualizers.push({
      name: displayVars[0]?.[0] ?? "tree",
      type: "tree",
      props: {
        rootKey: displayVars[0]?.[0] ?? "root",
        nodes: displayVars[0]?.[1],
        highlightNodes: [],
      },
    });
  }
  if (/\b(graph|adj|neighbors|edges|vertex|vertices|node)\b/.test(expression)) {
    visualizers.push({ name: "graph", type: "graph", props: { nodes: [], edges: [] } });
  }
  if (visualizers.length === 0) {
    visualizers.push({
      name: "unknown",
      type: "unknown",
      props: { message: "Unable to infer a visualizer for this trace step." },
    });
  }
  return visualizers;
}
