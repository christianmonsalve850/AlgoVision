import { NextResponse } from "next/server";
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
