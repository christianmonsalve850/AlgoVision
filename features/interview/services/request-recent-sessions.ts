import { requestJson } from "@/features/interview/services/request-json";
import { isRecord } from "@/features/interview/utils/is-record";
import { isValidDuration } from "@/features/interview/constants";
import type {
  InterviewResult,
  RecentSessionMetadata,
  Session,
} from "@/features/interview/types";

function isInterviewResult(value: unknown): value is InterviewResult {
  return value === "Passed" || value === "Partial" || value === "Failed";
}

function isRecentSessionMetadata(
  value: unknown,
): value is RecentSessionMetadata {
  return (
    isRecord(value) &&
    typeof value.sessionId === "string" &&
    value.sessionId.length > 0 &&
    (value.status === "completed" || value.status === "timed_out") &&
    typeof value.difficulty === "string" &&
    value.difficulty.length > 0 &&
    isValidDuration(value.duration) &&
    typeof value.date === "string" &&
    Number.isFinite(Date.parse(value.date)) &&
    typeof value.problemsSolved === "number" &&
    Number.isInteger(value.problemsSolved) &&
    typeof value.totalProblems === "number" &&
    Number.isInteger(value.totalProblems) &&
    value.totalProblems > 0 &&
    value.problemsSolved >= 0 &&
    value.problemsSolved <= value.totalProblems &&
    typeof value.score === "number" &&
    Number.isFinite(value.score) &&
    value.score >= 0 &&
    value.score <= 100 &&
    isInterviewResult(value.result)
  );
}

function isRecentSessionsResponse(
  value: unknown,
): value is { sessions: RecentSessionMetadata[] } {
  return (
    isRecord(value) &&
    Array.isArray(value.sessions) &&
    value.sessions.every(isRecentSessionMetadata)
  );
}

export async function requestRecentSessions(): Promise<Session[]> {
  const result = await requestJson(
    "/api/v1/sessions",
    { method: "GET", cache: "no-store" },
    {
      context: "Recent sessions API",
      includeBodyInParseError: false,
    },
  );

  if (!isRecentSessionsResponse(result)) {
    throw new Error("Recent sessions API returned an invalid response.");
  }

  return result.sessions.map((session) => ({
    ...session,
    date: new Date(session.date),
  }));
}
