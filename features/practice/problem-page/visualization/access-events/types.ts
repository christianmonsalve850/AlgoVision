import type { VariableValue } from "@/lib/trace-types";

/** Language-neutral description of a source-level data structure access. */
export type AccessEvent =
  | {
      structure: { name: string; kind: "array" };
      operation: AccessOperation;
      location: { kind: "index"; index: number };
      pointerName?: string;
    }
  | {
      structure: { name: string; kind: "hashmap" };
      operation: AccessOperation;
      location: { kind: "key"; key: string };
      pointerName?: string;
    };

export type AccessOperation = "read" | "write" | "delete" | "contains";

/** A trace step's values let interpreters validate and resolve events. */
export interface AccessEventContext {
  variables: Record<string, VariableValue>;
  expression: string;
}
