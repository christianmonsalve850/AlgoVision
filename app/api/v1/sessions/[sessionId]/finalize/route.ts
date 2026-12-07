import { NextResponse } from "next/server";
import type {
  SessionRouteContext,
} from "@/app/types/api-types";
import { createClient } from "@/lib/supabase/server";

interface FinalizationResult {
  sessionId: string;
  status: "completed" | "timed_out";
  submittedCount: number;
  unsubmittedCount: number;
  score: number;
  alreadyFinalized: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFinalizationResult(value: unknown): value is FinalizationResult {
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

export async function POST(
  _request: Request,
  { params }: SessionRouteContext,
) {
  const { sessionId } = await params;

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data, error } = await supabase.rpc(
      "finalize_assessment_session",
      { p_session_id: sessionId },
    );

    if (error) {
      if (error.code === "22P02") {
        return NextResponse.json(
          { error: "Assessment session not found." },
          { status: 404 },
        );
      }

      if (error.code === "PGRST202" || error.code === "42883") {
        console.error("Assessment finalization RPC is unavailable:", {
          code: error.code,
          message: error.message,
          sessionId,
        });
        return NextResponse.json(
          {
            error:
              "Assessment finalization is not installed in the database. Apply the finalization migration and refresh the Supabase API schema.",
          },
          { status: 503 },
        );
      }

      console.error("Failed to finalize assessment session:", {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
        sessionId,
        userId: user.id,
      });
      return NextResponse.json(
        { error: "Failed to finalize assessment session." },
        { status: 500 },
      );
    }

    if (isRecord(data) && data.error === "not_found") {
      return NextResponse.json(
        { error: "Assessment session not found." },
        { status: 404 },
      );
    }

    if (isRecord(data) && data.error === "session_expired") {
      return NextResponse.json(
        { error: "Assessment session has expired." },
        { status: 409 },
      );
    }

    if (isRecord(data) && data.error === "not_in_progress") {
      return NextResponse.json(
        { error: "Assessment session cannot be finalized in its current state." },
        { status: 409 },
      );
    }

    if (isRecord(data) && data.error === "no_problems") {
      return NextResponse.json(
        { error: "Assessment session has no assigned problems." },
        { status: 409 },
      );
    }

    if (!isFinalizationResult(data)) {
      console.error("Finalization RPC returned an invalid response:", {
        sessionId,
        result: data,
      });
      return NextResponse.json(
        { error: "Assessment finalization returned an invalid response." },
        { status: 500 },
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("Unexpected error while finalizing assessment:", error);
    return NextResponse.json(
      { error: "Failed to finalize assessment session." },
      { status: 500 },
    );
  }
}
