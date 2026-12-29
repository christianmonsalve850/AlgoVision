import type { TraceStep } from "@/lib/trace-types";
import type { AccessEvent } from "../../access-events/types";
import { getDisplayVariables, isSerializedCallable, isTreeNodeVariable } from "../../trace/variables";
import type { LanguageAdapter } from "../adapter";
import { extractArrayAccessEvents } from "./structures/array/access-events";
import { extractHashMapAccessEvents } from "./structures/hashmap/access-events";

export class PythonAdapter implements LanguageAdapter {
  readonly language = "python";

  extractAccessEvents(step: TraceStep): AccessEvent[] {
    const variables = getDisplayVariables(step.variables);
    return variables.flatMap(([name, value]) => {
      if (Array.isArray(value) && value.every((entry) => typeof entry === "number")) {
        return extractArrayAccessEvents(step, name);
      }
      if (
        value !== null &&
        typeof value === "object" &&
        !Array.isArray(value) &&
        !isSerializedCallable(value) &&
        !isTreeNodeVariable(step, name)
      ) {
        return extractHashMapAccessEvents(step, name);
      }
      return [];
    });
  }
}

export const pythonAdapter = new PythonAdapter();
