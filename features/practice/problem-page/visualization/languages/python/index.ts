import type { TraceStep } from "@/lib/trace-types";
import type { AccessEvent } from "../../access-events/types";
import {
  getDisplayVariables,
  isGraphNodeVariable,
  isSerializedCallable,
  isTreeNodeVariable,
} from "../../trace/variables";
import type { LanguageAdapter } from "../adapter";
import { extractArrayAccessEvents } from "./structures/array/access-events";
import { extractGraphAccessEvents } from "./structures/graph/access-events";
import { extractHashMapAccessEvents } from "./structures/hashmap/access-events";
import { extractTreeAccessEvents } from "./structures/tree/access-events";

export class PythonAdapter implements LanguageAdapter {
  readonly language = "python";

  extractAccessEvents(step: TraceStep): AccessEvent[] {
    const treeEvents = extractTreeAccessEvents(step);
    const graphEvents = extractGraphAccessEvents(step);
    const variables = getDisplayVariables(step.variables);
    const collectionEvents = variables.flatMap(([name, value]) => {
      if (Array.isArray(value) && value.every((entry) => typeof entry === "number")) {
        return extractArrayAccessEvents(step, name);
      }
      if (
        value !== null &&
        typeof value === "object" &&
        !Array.isArray(value) &&
        !isGraphNodeVariable(step, name) &&
        !isSerializedCallable(value) &&
        !isTreeNodeVariable(step, name)
      ) {
        return extractHashMapAccessEvents(step, name);
      }
      return [];
    });
    return [...treeEvents, ...graphEvents, ...collectionEvents];
  }
}

export const pythonAdapter = new PythonAdapter();
