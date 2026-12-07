import type { AssessmentSessionResults } from "@/features/interview/assessment/types";
import { requestJson } from "@/features/interview/services/request-json";
import { isRecord } from "@/features/interview/utils/is-record";
import { isValidDuration } from "@/features/interview/constants";

function isAssessmentSessionResults(
  value: unknown,
): value is AssessmentSessionResults {
  return (
    isRecord(value) &&
    typeof value.sessionId === "string" &&
    value.sessionId.length > 0 &&
    (value.status === "completed" || value.status === "timed_out") &&
    typeof value.score === "number" &&
    Number.isFinite(value.score) &&
    value.score >= 0 &&
    value.score <= 100 &&
    typeof value.difficulty === "string" &&
    value.difficulty.length > 0 &&
    isValidDuration(value.duration) &&
    typeof value.problemsSolved === "number" &&
    Number.isInteger(value.problemsSolved) &&
    typeof value.unsubmittedCount === "number" &&
    Number.isInteger(value.unsubmittedCount) &&
    typeof value.totalProblems === "number" &&
    Number.isInteger(value.totalProblems) &&
    value.problemsSolved >= 0 &&
    value.unsubmittedCount >= 0 &&
    value.totalProblems > 0 &&
    value.problemsSolved <= value.totalProblems &&
    value.unsubmittedCount <= value.totalProblems &&
    value.problemsSolved + value.unsubmittedCount === value.totalProblems
  );
}

export async function requestAssessmentSessionResults(
  sessionId: string,
): Promise<AssessmentSessionResults> {
  const result = await requestJson(
    `/api/v1/sessions/${encodeURIComponent(sessionId)}`,
    { method: "GET", cache: "no-store" },
    {
      context: "Assessment results API",
      includeBodyInParseError: false,
    },
  );

  if (!isAssessmentSessionResults(result)) {
    throw new Error("Assessment results API returned an invalid response.");
  }

  return result;
}
