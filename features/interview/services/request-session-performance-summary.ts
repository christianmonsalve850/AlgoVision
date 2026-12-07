import { requestJson } from "@/features/interview/services/request-json";
import { isRecord } from "@/features/interview/utils/is-record";
import type { SessionPerformanceSummary } from "@/features/interview/types";

function isSessionPerformanceSummary(
  value: unknown,
): value is SessionPerformanceSummary {
  return (
    isRecord(value) &&
    typeof value.completedSessions === "number" &&
    Number.isInteger(value.completedSessions) &&
    value.completedSessions >= 0 &&
    typeof value.averageScore === "number" &&
    Number.isFinite(value.averageScore) &&
    value.averageScore >= 0 &&
    value.averageScore <= 100 &&
    typeof value.passRate === "number" &&
    Number.isFinite(value.passRate) &&
    value.passRate >= 0 &&
    value.passRate <= 100 &&
    typeof value.passedSessions === "number" &&
    Number.isInteger(value.passedSessions) &&
    value.passedSessions >= 0 &&
    typeof value.partialSessions === "number" &&
    Number.isInteger(value.partialSessions) &&
    value.partialSessions >= 0 &&
    typeof value.failedSessions === "number" &&
    Number.isInteger(value.failedSessions) &&
    value.failedSessions >= 0 &&
    value.passedSessions + value.partialSessions + value.failedSessions ===
      value.completedSessions
  );
}

export async function requestSessionPerformanceSummary(): Promise<SessionPerformanceSummary> {
  const result = await requestJson(
    "/api/v1/sessions/summary",
    { method: "GET", cache: "no-store" },
    {
      context: "Session performance summary API",
      includeBodyInParseError: false,
    },
  );

  if (!isSessionPerformanceSummary(result)) {
    throw new Error(
      "Session performance summary API returned an invalid response.",
    );
  }

  return result;
}
