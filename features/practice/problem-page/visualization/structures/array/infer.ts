import type { TraceStep } from "@/lib/trace-types";
import type { AccessEvent } from "../../access-events/types";
import type { ArrayVisualizerConfig } from "../../registry/types";
import { getDisplayVariables } from "../../trace/variables";
import type { StructureInterpreter } from "../interpreter";

export function inferArrayVisualizers(
  step: TraceStep,
  events: AccessEvent[],
): ArrayVisualizerConfig[] {
  return getDisplayVariables(step.variables).flatMap(([name, value]) => {
    if (!Array.isArray(value) || !value.every((entry) => typeof entry === "number")) return [];
    const accesses = events.filter(
      (event) => event.structure.kind === "array" && event.structure.name === name,
    );
    const pointers = accesses.flatMap((event) => {
      if (event.structure.kind !== "array" || event.location.kind !== "index" || !event.pointerName) return [];
      return [{ name: event.pointerName, index: event.location.index }];
    });
    const indices = accesses.flatMap((event) => {
      if (event.structure.kind !== "array" || event.location.kind !== "index") return [];
      return [event.location.index];
    });
    return [{
      name,
      type: "array" as const,
      props: {
        data: value as number[],
        pointers: pointers.filter((pointer, index) =>
          pointers.findIndex((candidate) => candidate.name === pointer.name && candidate.index === pointer.index) === index,
        ),
        keepPointers: true,
        highlightedIndices: Array.from(new Set(indices)),
      },
    }];
  });
}

export const arrayInterpreter: StructureInterpreter<ArrayVisualizerConfig> = {
  kind: "array",
  infer: inferArrayVisualizers,
};
