import { NextResponse } from "next/server";
import type { AssessmentSessionResults } from "@/features/interview/assessment/types";
import { parseAssessmentDifficulties } from "@/features/interview/assessment/utils/parse-assessment-difficulties";
import { isAssessmentSessionExpired } from "@/features/interview/assessment/utils/is-assessment-session-expired";
import {
  isValidDuration,
  isValidProblemCount,
} from "@/features/interview/constants";
import { createClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

export interface InterviewRequestBase {
  problemId: string;
  language: string;
}

interface ProblemExecutionConfig {
  class_name: string;
  function_name: string;
}

type Result<T> = { ok: true; value: T } | { ok: false; response: NextResponse };

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

type SessionResultsValidation =
  | { ok: true; value: AssessmentSessionResults }
  | { ok: false; reason: "not_finalized" | "invalid" };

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

export function isInterviewRequestBase(
  value: unknown,
): value is InterviewRequestBase {
  return (
    isRecord(value) &&
    typeof value.problemId === "string" &&
    value.problemId.length > 0 &&
    typeof value.language === "string" &&
    value.language.length > 0
  );
}

export async function parseRequestBody<T>(
  request: Request,
  isValidRequest: (value: unknown) => value is T,
): Promise<Result<T>> {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400 },
      ),
    };
  }

  if (!isValidRequest(body)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Missing or invalid required fields" },
        { status: 400 },
      ),
    };
  }

  return { ok: true, value: body };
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

export function validateInterviewLanguage(
  language: string,
): NextResponse | null {
  if (language === "Python") {
    return null;
  }

  return NextResponse.json(
    {
      error: {
        code: "UNSUPPORTED_LANGUAGE",
        message: "Only Python is supported right now.",
      },
    },
    { status: 422 },
  );
}

export async function authenticateInterviewRequest(): Promise<
  Result<{ supabase: SupabaseServerClient; userId: string }>
> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  return { ok: true, value: { supabase, userId: user.id } };
}

export async function loadProblemExecutionConfig(
  supabase: SupabaseServerClient,
  problemId: string,
): Promise<Result<ProblemExecutionConfig>> {
  const { data: problem, error: problemError } = await supabase
    .from("problems")
    .select("class_name, function_name")
    .eq("id", problemId)
    .maybeSingle();

  if (problemError) {
    console.error("Failed to load interview problem execution metadata:", {
      code: problemError.code,
      message: problemError.message,
      problemId,
    });
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: {
            code: "PROBLEM_LOOKUP_FAILED",
            message: "Could not load the problem execution configuration.",
          },
        },
        { status: 500 },
      ),
    };
  }

  if (!problem) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Problem not found" },
        { status: 404 },
      ),
    };
  }

  if (
    typeof problem.class_name !== "string" ||
    problem.class_name.length === 0 ||
    typeof problem.function_name !== "string" ||
    problem.function_name.length === 0
  ) {
    console.error("Interview problem has invalid execution metadata:", {
      problemId,
    });
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: {
            code: "INVALID_PROBLEM_CONFIGURATION",
            message: "The problem execution configuration is invalid.",
          },
        },
        { status: 500 },
      ),
    };
  }

  return {
    ok: true,
    value: {
      class_name: problem.class_name,
      function_name: problem.function_name,
    },
  };
}
