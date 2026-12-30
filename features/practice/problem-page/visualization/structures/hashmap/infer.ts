import type { TraceStep } from "@/lib/trace-types";
import type { AccessEvent } from "../../access-events/types";
import type { HashMapVisualizerConfig } from "../../registry/types";
import {
  getDisplayVariables,
  isGraphNodeVariable,
  isSerializedCallable,
  isTreeNodeVariable,
} from "../../trace/variables";
import type { StructureInterpreter } from "../interpreter";

export function inferHashMapVisualizers(
  step: TraceStep,
  events: AccessEvent[],
): HashMapVisualizerConfig[] {
  return getDisplayVariables(step.variables).flatMap(([name, value]) => {
    if (
      value === null ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      isGraphNodeVariable(step, name) ||
      isSerializedCallable(value) ||
      isTreeNodeVariable(step, name)
    ) {
      return [];
    }
    const accesses = events.filter(
      (event) => event.structure.kind === "hashmap" && event.structure.name === name,
    );
    const pointers = accesses.flatMap((event) => {
      if (event.structure.kind !== "hashmap" || event.location.kind !== "key" || !event.pointerName) return [];
      return [{ name: event.pointerName, key: event.location.key }];
    });
    const keys = accesses.flatMap((event) => {
      if (event.structure.kind !== "hashmap" || event.location.kind !== "key") return [];
      return [event.location.key];
    });
    return [{
      name,
      type: "hashmap" as const,
      props: {
        entries: Object.entries(value).map(([key, entryValue]) => ({ key, value: entryValue })),
        pointers: pointers.filter((pointer, index) =>
          pointers.findIndex((candidate) => candidate.name === pointer.name && candidate.key === pointer.key) === index,
        ),
        keepPointers: true,
        highlightedKeys: Array.from(new Set(keys)),
      },
    }];
  });
}

export const hashMapInterpreter: StructureInterpreter<HashMapVisualizerConfig> = {
  kind: "hashmap",
  infer: inferHashMapVisualizers,
};
