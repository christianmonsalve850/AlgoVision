import type { TraceStep } from "@/lib/trace-types";
import type { AccessEvent } from "../access-events/types";

/** Structure-specific interpretation turns normalized accesses into render state. */
export interface StructureInterpreter<TVisualization> {
  readonly kind: AccessEvent["structure"]["kind"];
  infer(step: TraceStep, events: AccessEvent[]): TVisualization[];
}
