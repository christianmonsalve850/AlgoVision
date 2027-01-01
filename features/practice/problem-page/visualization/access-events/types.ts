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
    }
  | {
      structure: { name: string; kind: "tree" };
      operation: AccessOperation;
      location: { kind: "node"; nodeId: string } | { kind: "edge"; edgeId: string };
    }
  | {
      structure: { name: string; kind: "graph" };
      operation: AccessOperation;
      location: { kind: "node"; nodeId: string } | { kind: "edge"; edgeId: string };
    };

export type AccessOperation =
  | "read"
  | "write"
  | "delete"
  | "contains"
  | "construct";
