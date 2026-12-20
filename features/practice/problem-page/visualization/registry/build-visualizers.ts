import type { TraceStep } from "@/lib/trace-types";
import { pythonAdapter } from "../languages/python";
import { arrayInterpreter } from "../structures/array/infer";
import { hashMapInterpreter } from "../structures/hashmap/infer";
import { inferTreeVisualizer } from "../structures/tree/infer";
import type { VisualizerConfig } from "./types";

export function buildVisualizers(step: TraceStep): VisualizerConfig[] {
  const events = pythonAdapter.extractAccessEvents(step);
  const visualizers: VisualizerConfig[] = [
    ...arrayInterpreter.infer(step, events),
    ...hashMapInterpreter.infer(step, events),
  ];
  const expression = (step.expression ?? "").toLowerCase();

  const treeVisualizer = inferTreeVisualizer(step);
  if (treeVisualizer) visualizers.push(treeVisualizer);

  if (
    !step.treeSnapshot &&
    /\b(graph|adj|neighbors|edges|vertex|vertices|node)\b/.test(expression)
  ) {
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
