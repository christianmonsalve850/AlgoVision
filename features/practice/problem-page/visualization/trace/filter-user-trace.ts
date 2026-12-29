import type { TraceStep } from "@/lib/trace-types";

const IGNORED_FUNCTIONS = new Set([
  "<module>",
  "__getattr__",
  "__init__",
  "attr",
  "importlib",
]);

export function filterUserTrace(trace: TraceStep[]): TraceStep[] {
  return trace.filter(
    (step) =>
      !IGNORED_FUNCTIONS.has(step.function) &&
      step.event !== "exception" &&
      !(step.event === "return" && /^\s*def\s/.test(step.expression)),
  );
}
