import { NextResponse } from "next/server";
import { authenticateInterviewRequest } from "@/app/api/v1/interview/route-helpers";
import {
  getAssessmentTimeoutStatus,
  parseSessionStatusRequest,
  validateFinalizedSessionResults,
} from "@/app/api/v1/sessions/route-helpers";
import type { SessionRouteContext } from "@/app/types/api-types";

export async function GET(
  _request: Request,
  { params }: SessionRouteContext,
) {
  const { sessionId } = await params;

  try {
    const auth = await authenticateInterviewRequest();
    if (!auth.ok) {
      return auth.response;
    }
    const { supabase, userId } = auth.value;

    const { data: session, error: sessionError } = await supabase
      .from("sessions")
      .select(
        "id, status, score, difficulties, duration, problem_count, submitted_count, unsubmitted_count",
      )
      .eq("id", sessionId)
      .eq("user_id", userId)
      .maybeSingle();

    if (sessionError?.code === "22P02") {
      return NextResponse.json(
        { error: "Assessment session not found." },
        { status: 404 },
      );
    }

    if (sessionError) {
      console.error("Failed to load assessment session results:", {
        code: sessionError.code,
        message: sessionError.message,
        details: sessionError.details,
        hint: sessionError.hint,
        sessionId,
        userId,
      });
      return NextResponse.json(
        { error: "Failed to load assessment session results." },
        { status: 500 },
      );
    }

    if (!session) {
      return NextResponse.json(
        { error: "Assessment session not found." },
        { status: 404 },
      );
    }

    const result = validateFinalizedSessionResults(session);
    if (!result.ok && result.reason === "not_finalized") {
      return NextResponse.json(
        { error: "Assessment session has not been finalized." },
        { status: 409 },
      );
    }

    if (!result.ok) {
      console.error("Finalized assessment session has invalid result data:", {
        sessionId,
        userId,
      });
      return NextResponse.json(
        { error: "Finalized assessment session has invalid result data." },
        { status: 500 },
      );
    }

    return NextResponse.json(result.value, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Unexpected error while loading assessment session results:", {
      sessionId,
      error,
    });
    return NextResponse.json(
      { error: "Failed to load assessment session results." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request, { params }: SessionRouteContext) {
  const { sessionId } = await params;
  const auth = await authenticateInterviewRequest();
  if (!auth.ok) {
    return auth.response;
  }
  const { supabase, userId } = auth.value;

  try {
    const parsedRequest = await parseSessionStatusRequest(request);
    if (!parsedRequest.ok) {
      return parsedRequest.response;
    }
    const status = parsedRequest.value;

    if (status === "timed_out") {
      const { data: currentSession, error: lookupError } = await supabase
        .from("sessions")
        .select("id, status, started_at, duration")
        .eq("id", sessionId)
        .eq("user_id", userId)
        .maybeSingle();

      if (lookupError?.code === "22P02") {
        return NextResponse.json(
          { error: "Assessment session not found." },
          { status: 404 },
        );
      }

      if (lookupError) {
        console.error("Failed to load assessment session timeout:", {
          code: lookupError.code,
          message: lookupError.message,
          details: lookupError.details,
          hint: lookupError.hint,
        });
        return NextResponse.json(
          { error: "Failed to update assessment session status." },
          { status: 500 },
        );
      }

      if (!currentSession) {
        return NextResponse.json(
          { error: "Assessment session not found." },
          { status: 404 },
        );
      }

      const timeoutStatus = getAssessmentTimeoutStatus(currentSession);
      if (timeoutStatus === "already_timed_out") {
        return NextResponse.json({ sessionId: currentSession.id });
      }

      if (timeoutStatus !== "expired") {
        return NextResponse.json(
          { error: "Assessment session has not timed out." },
          { status: 409 },
        );
      }
    }

    const { data: session, error: updateError } = await supabase
      .from("sessions")
      .update({ status })
      .eq("id", sessionId)
      .eq("user_id", userId)
      .eq("status", "in_progress")
      .select("id")
      .maybeSingle();

    if (updateError?.code === "22P02") {
      return NextResponse.json(
        { error: "Assessment session not found." },
        { status: 404 },
      );
    }

    if (updateError) {
      console.error(`Failed to mark assessment session as ${status}:`, {
        code: updateError.code,
        message: updateError.message,
        details: updateError.details,
        hint: updateError.hint,
      });

      return NextResponse.json(
        { error: `Failed to mark assessment session as ${status}.` },
        { status: 500 },
      );
    }

    if (!session) {
      if (status === "timed_out") {
        const { data: currentSession, error: lookupError } = await supabase
          .from("sessions")
          .select("id, status")
          .eq("id", sessionId)
          .eq("user_id", userId)
          .maybeSingle();

        if (lookupError) {
          console.error("Failed to verify assessment session status:", {
            code: lookupError.code,
            message: lookupError.message,
            details: lookupError.details,
            hint: lookupError.hint,
          });
          return NextResponse.json(
            { error: "Failed to update assessment session status." },
            { status: 500 },
          );
        }

        if (currentSession?.status === "timed_out") {
          return NextResponse.json({ sessionId: currentSession.id });
        }
      }
      return NextResponse.json(
        { error: "Assessment session not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({ sessionId: session.id });
  } catch (error) {
    console.error("Unexpected error while updating assessment session:", error);
    return NextResponse.json(
      { error: "Failed to update assessment session status." },
      { status: 500 },
    );
  }
}
