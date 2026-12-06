import type { AssessmentSessionResults } from "@/features/interview/assessment/types";
import { requestJson } from "@/features/interview/services/request-json";
import { isRecord } from "@/features/interview/utils/is-record";

const VALID_DURATIONS = [15, 30, 45, 60];

function isAssessmentSessionResults(
  value: unknown,
): value is AssessmentSessionResults {
  return (
    isRecord(value) &&
    typeof value.sessionId === "string" &&
    value.sessionId.length > 0 &&
    value.status === "completed" &&
    typeof value.score === "number" &&
    Number.isFinite(value.score) &&
    value.score >= 0 &&
    value.score <= 100 &&
    typeof value.difficulty === "string" &&
    value.difficulty.length > 0 &&
    typeof value.duration === "number" &&
    VALID_DURATIONS.includes(value.duration) &&
    typeof value.problemsSolved === "number" &&
    Number.isInteger(value.problemsSolved) &&
    typeof value.totalProblems === "number" &&
    Number.isInteger(value.totalProblems) &&
    value.problemsSolved >= 0 &&
    value.totalProblems > 0 &&
    value.problemsSolved <= value.totalProblems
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
