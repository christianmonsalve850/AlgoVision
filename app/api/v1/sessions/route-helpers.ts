import { NextResponse } from "next/server";
import type { RequestStartSessionOptions } from "@/app/types/api-types";
import type { AssessmentSessionResults } from "@/features/interview/assessment/types";
import { parseAssessmentDifficulties } from "@/features/interview/assessment/utils/parse-assessment-difficulties";
import { isAssessmentSessionExpired } from "@/features/interview/assessment/utils/is-assessment-session-expired";
import {
  isValidDuration,
  isValidProblemCount,
  VALID_DIFFICULTIES,
} from "@/features/interview/constants";
import { isSupportedLanguage } from "@/features/code-editor/languages";
import type {
  Difficulty,
  SessionPerformanceSummary,
} from "@/features/interview/types";

type Result<T> = { ok: true; value: T } | { ok: false; response: NextResponse };
type SessionResultsValidation =
  | { ok: true; value: AssessmentSessionResults }
  | { ok: false; reason: "not_finalized" | "invalid" };

type NumericRpcValue = number | string;

export interface SessionPerformanceSummaryRpcRow {
  completed_sessions: NumericRpcValue;
  average_score: NumericRpcValue;
  pass_rate: NumericRpcValue;
  passed_sessions: NumericRpcValue;
  partial_sessions: NumericRpcValue;
  failed_sessions: NumericRpcValue;
}

export interface FinalizationResult {
  sessionId: string;
  status: "completed" | "timed_out";
  submittedCount: number;
  unsubmittedCount: number;
  score: number;
  alreadyFinalized: boolean;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseNumber(value: unknown): number | null {
  if (
    typeof value !== "number" &&
    (typeof value !== "string" || value.trim() === "")
  ) {
    return null;
  }

  const parsedValue = Number(value);
  return Number.isFinite(parsedValue) ? parsedValue : null;
}

function isDifficulty(value: unknown): value is Difficulty {
  return VALID_DIFFICULTIES.some((difficulty) => difficulty === value);
}

export function isValidRequestBody(
  body: unknown,
): body is RequestStartSessionOptions {
  return (
    typeof body === "object" &&
    body !== null &&
    "difficulties" in body &&
    Array.isArray(body.difficulties) &&
    body.difficulties.every(isDifficulty) &&
    "duration" in body &&
    isValidDuration(body.duration) &&
    "problemCount" in body &&
    isValidProblemCount(body.problemCount) &&
    "language" in body &&
    isSupportedLanguage(body.language)
  );
}

export function validateFinalizedSessionResults(
  value: unknown,
): SessionResultsValidation {
  if (!isRecord(value)) {
    return { ok: false, reason: "invalid" };
  }

  if (value.status !== "completed" && value.status !== "timed_out") {
    return { ok: false, reason: "not_finalized" };
  }

  const difficulties = parseAssessmentDifficulties(value.difficulties);
  const durationValue = parseNumber(value.duration);
  const problemCount = parseNumber(value.problem_count);
  const submittedCount = parseNumber(value.submitted_count);
  const unsubmittedCount = parseNumber(value.unsubmitted_count);
  const score = parseNumber(value.score);
  const duration = isValidDuration(durationValue) ? durationValue : undefined;

  if (
    typeof value.id !== "string" ||
    value.id.length === 0 ||
    difficulties === null ||
    duration === undefined ||
    problemCount === null ||
    !Number.isInteger(problemCount) ||
    !isValidProblemCount(problemCount) ||
    submittedCount === null ||
    !Number.isInteger(submittedCount) ||
    submittedCount < 0 ||
    submittedCount > problemCount ||
    unsubmittedCount === null ||
    !Number.isInteger(unsubmittedCount) ||
    unsubmittedCount < 0 ||
    unsubmittedCount > problemCount ||
    submittedCount + unsubmittedCount !== problemCount ||
    score === null ||
    score < 0 ||
    score > 100
  ) {
    return { ok: false, reason: "invalid" };
  }

  return {
    ok: true,
    value: {
      sessionId: value.id,
      status: value.status,
      score,
      difficulty: difficulties.length > 0 ? difficulties.join(", ") : "Random",
      duration,
      problemsSolved: submittedCount,
      unsubmittedCount,
      totalProblems: problemCount,
    },
  };
}

export function getAssessmentTimeoutStatus(
  value: unknown,
  now = Date.now(),
): "already_timed_out" | "expired" | "not_expired" {
  if (!isRecord(value)) {
    return "not_expired";
  }

  if (value.status === "timed_out") {
    return "already_timed_out";
  }

  if (value.status !== "in_progress") {
    return "not_expired";
  }

  const durationMinutes = parseNumber(value.duration);

  if (
    typeof value.started_at !== "string" ||
    durationMinutes === null ||
    !isAssessmentSessionExpired(value.started_at, durationMinutes, now)
  ) {
    return "not_expired";
  }

  return "expired";
}

function isSessionStatus(
  value: unknown,
): value is "abandoned" | "timed_out" {
  return value === "abandoned" || value === "timed_out";
}

export async function parseSessionStatusRequest(
  request: Request,
): Promise<Result<"abandoned" | "timed_out">> {
  const requestBody = await request.text();
  if (requestBody.length === 0) {
    return { ok: true, value: "abandoned" };
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(requestBody);
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400 },
      ),
    };
  }

  if (!isRecord(parsedBody) || !isSessionStatus(parsedBody.status)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Missing or invalid session status." },
        { status: 400 },
      ),
    };
  }

  return { ok: true, value: parsedBody.status };
}

export function isFinalizationResult(
  value: unknown,
): value is FinalizationResult {
  return (
    isRecord(value) &&
    typeof value.sessionId === "string" &&
    (value.status === "completed" || value.status === "timed_out") &&
    typeof value.submittedCount === "number" &&
    Number.isInteger(value.submittedCount) &&
    value.submittedCount >= 0 &&
    typeof value.unsubmittedCount === "number" &&
    Number.isInteger(value.unsubmittedCount) &&
    value.unsubmittedCount >= 0 &&
    typeof value.score === "number" &&
    Number.isFinite(value.score) &&
    value.score >= 0 &&
    value.score <= 100 &&
    typeof value.alreadyFinalized === "boolean"
  );
}

function parseNumericValue(value: NumericRpcValue): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (value.trim() === "") {
    return null;
  }

  const parsedValue = Number(value);
  return Number.isFinite(parsedValue) ? parsedValue : null;
}

export function parseSessionPerformanceSummary(
  data: SessionPerformanceSummaryRpcRow[] | null,
): SessionPerformanceSummary | null {
  const summaryRow = data?.length === 1 ? data[0] : null;
  if (!summaryRow) {
    return null;
  }

  const completedSessions = parseNumericValue(summaryRow.completed_sessions);
  const averageScore = parseNumericValue(summaryRow.average_score);
  const passRate = parseNumericValue(summaryRow.pass_rate);
  const passedSessions = parseNumericValue(summaryRow.passed_sessions);
  const partialSessions = parseNumericValue(summaryRow.partial_sessions);
  const failedSessions = parseNumericValue(summaryRow.failed_sessions);

  if (
    completedSessions === null ||
    !Number.isInteger(completedSessions) ||
    completedSessions < 0 ||
    passedSessions === null ||
    !Number.isInteger(passedSessions) ||
    passedSessions < 0 ||
    partialSessions === null ||
    !Number.isInteger(partialSessions) ||
    partialSessions < 0 ||
    failedSessions === null ||
    !Number.isInteger(failedSessions) ||
    failedSessions < 0 ||
    passedSessions + partialSessions + failedSessions !== completedSessions ||
    averageScore === null ||
    averageScore < 0 ||
    averageScore > 100 ||
    passRate === null ||
    passRate < 0 ||
    passRate > 100
  ) {
    return null;
  }

  return {
    completedSessions,
    averageScore,
    passRate,
    passedSessions,
    partialSessions,
    failedSessions,
  };
}
