import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  authenticateInterviewRequest,
  validateCompletedSessionResults,
} from "@/app/api/v1/interview/route-helpers";
import type { RequestStartSessionOptions } from "@/app/types/api-types";
import type {
  Difficulty,
  Duration,
  RecentSessionMetadata,
} from "@/features/interview/types";
import { isSupportedLanguage } from "@/features/code-editor/languages";
import type { ProblemDescription } from "@/features/interview/assessment/types";
import { getAssessmentResult } from "@/features/interview/utils/get-assessment-result";

const RECENT_SESSION_LIMIT = 5;
const validDifficulties: Difficulty[] = ["Easy", "Medium", "Hard"];
const validDurations: Duration[] = [15, 30, 45, 60];
const validProblemCounts = [1, 2, 3];

function isDifficulty(value: unknown): value is Difficulty {
  return validDifficulties.some((difficulty) => difficulty === value);
}

function isValidRequestBody(body: unknown): body is RequestStartSessionOptions {
  return (
    typeof body === "object" &&
    body !== null &&
    "difficulties" in body &&
    Array.isArray(body.difficulties) &&
    body.difficulties.every(isDifficulty) &&
    "duration" in body &&
    validDurations.some((duration) => duration === body.duration) &&
    "problemCount" in body &&
    typeof body.problemCount === "number" &&
    validProblemCounts.includes(body.problemCount) &&
    "language" in body &&
    isSupportedLanguage(body.language)
  );
}

export async function GET() {
  let userId: string | null = null;

  try {
    const auth = await authenticateInterviewRequest();
    if (!auth.ok) {
      return auth.response;
    }
    const { supabase } = auth.value;
    userId = auth.value.userId;

    const { data: sessions, error } = await supabase
      .from("sessions")
      .select(
        "id, status, score, difficulties, duration, problem_count, submitted_count, completed_at",
      )
      .eq("user_id", userId)
      .eq("status", "completed")
      .not("completed_at", "is", null)
      .order("completed_at", { ascending: false })
      .limit(RECENT_SESSION_LIMIT);

    if (error) {
      console.error("Failed to load recent assessment sessions:", {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
        userId,
      });
      return NextResponse.json(
        { error: "Failed to load recent assessment sessions." },
        { status: 500 },
      );
    }

    const recentSessions: RecentSessionMetadata[] = [];
    for (const session of sessions ?? []) {
      const result = validateCompletedSessionResults(session);
      const completedAt = session.completed_at;

      if (
        !result.ok ||
        typeof completedAt !== "string" ||
        !Number.isFinite(Date.parse(completedAt))
      ) {
        console.error("Completed assessment session has invalid metadata:", {
          sessionId: session.id,
          userId,
        });
        return NextResponse.json(
          { error: "Completed assessment session has invalid metadata." },
          { status: 500 },
        );
      }

      recentSessions.push({
        sessionId: result.value.sessionId,
        difficulty: result.value.difficulty,
        duration: result.value.duration,
        date: completedAt,
        problemsSolved: result.value.problemsSolved,
        totalProblems: result.value.totalProblems,
        score: result.value.score,
        result: getAssessmentResult(result.value.score).label,
      });
    }

    return NextResponse.json(
      { sessions: recentSessions },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Unexpected error while loading recent assessment sessions:", {
      userId,
      error,
    });
    return NextResponse.json(
      { error: "Failed to load recent assessment sessions." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!isValidRequestBody(body)) {
    return NextResponse.json(
      { error: "Missing or invalid required fields" },
      { status: 400 },
    );
  }

  const { difficulties, duration, problemCount, language } = body;

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: sessionData, error: sessionsError } = await supabase
      .from("sessions")
      .insert({
        user_id: user.id,
        status: "in_progress",
        difficulties: difficulties,
        duration: duration,
        problem_count: problemCount,
        language,
      })
      .select("id, difficulties")
      .single();

    if (sessionsError) {
      console.error("Failed to insert assessment session into Supabase:", {
        code: sessionsError.code,
        message: sessionsError.message,
        details: sessionsError.details,
        hint: sessionsError.hint,
      });

      return NextResponse.json(
        { error: "Failed to insert session metadata." },
        { status: 500 },
      );
    }

    const { data: selectedProblems, error: problemError } = await supabase.rpc(
      "get_random_assessment_problems",
      {
        p_problem_limit: problemCount,
        p_difficulties: difficulties.length ? difficulties : null,
      },
    );

    if (problemError) {
      console.error("Failed to load assessment problems:", {
        code: problemError.code,
        message: problemError.message,
        details: problemError.details,
        hint: problemError.hint,
        sessionId: sessionData.id,
      });
      return NextResponse.json(
        { error: "Failed to load assessment problems." },
        { status: 500 },
      );
    }

    if (!selectedProblems || selectedProblems.length === 0) {
      return NextResponse.json(
        { error: "No assessment problems were returned." },
        { status: 500 },
      );
    }

    const problems = selectedProblems as ProblemDescription[];

    const sessionProblemRows = problems.map((problem, index) => ({
      session_id: sessionData.id,
      problem_id: problem.id,
      problem_index: index + 1,
    }));

    const { error: insertError } = await supabase
      .from("session_problems")
      .insert(sessionProblemRows);

    if (insertError) {
      console.error("Failed to save assessment session problems:", {
        code: insertError.code,
        message: insertError.message,
        details: insertError.details,
        hint: insertError.hint,
        sessionId: sessionData.id,
      });
      return NextResponse.json(
        { error: "Failed to save assessment session problems." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        sessionId: sessionData.id,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Unexpected error while starting assessment session:", error);
    return NextResponse.json(
      { error: "Failed to start session." },
      { status: 500 },
    );
  }
}
