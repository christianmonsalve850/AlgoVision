import type { TraceStep } from "@/lib/trace-types";
import type { AccessEvent } from "../access-events/types";

/** Converts syntax from one source language into language-neutral events. */
export interface LanguageAdapter {
  readonly language: string;
  extractAccessEvents(step: TraceStep): AccessEvent[];
}
