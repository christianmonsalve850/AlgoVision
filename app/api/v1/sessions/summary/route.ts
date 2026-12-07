import { NextResponse } from "next/server";
import { authenticateInterviewRequest } from "@/app/api/v1/interview/route-helpers";
import { parseSessionPerformanceSummary } from "@/app/api/v1/sessions/summary/route-helpers";

export async function GET() {
  let userId: string | null = null;

  try {
    const auth = await authenticateInterviewRequest();
    if (!auth.ok) {
      return auth.response;
    }

    const { supabase } = auth.value;
    userId = auth.value.userId;

    const { data, error } = await supabase.rpc(
      "get_assessment_session_summary",
    );

    if (error) {
      console.error("Failed to load assessment session summary:", {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
        userId,
      });
      return NextResponse.json(
        { error: "Failed to load assessment session summary." },
        { status: 500 },
      );
    }

    const summary = parseSessionPerformanceSummary(data);
    if (!summary) {
      console.error("Assessment session summary RPC returned invalid data:", {
        userId,
        data,
      });
      return NextResponse.json(
        { error: "Assessment session summary returned invalid data." },
        { status: 500 },
      );
    }

    return NextResponse.json(summary, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Unexpected error while loading assessment session summary:", {
      userId,
      error,
    });
    return NextResponse.json(
      { error: "Failed to load assessment session summary." },
      { status: 500 },
    );
  }
}
