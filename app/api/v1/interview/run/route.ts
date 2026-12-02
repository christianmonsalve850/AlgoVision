import { NextResponse } from "next/server";
import { executePython } from "@/lib/docker-runner/docker-runner";
import {
  authenticateInterviewRequest,
  isInterviewRequestBase,
  isRecord,
  loadProblemExecutionConfig,
  parseRequestBody,
  validateInterviewLanguage,
  type InterviewRequestBase,
} from "@/app/api/v1/interview/route-helpers";

export const runtime = "nodejs";

interface InterviewRunRequest extends InterviewRequestBase {
  sourceCode: string;
  input: Record<string, unknown> | unknown[];
  expectedOutput: unknown;
}

function isInterviewRunRequest(value: unknown): value is InterviewRunRequest {
  if (!isRecord(value) || !isInterviewRequestBase(value)) {
    return false;
  }

  return (
    typeof value.sourceCode === "string" &&
    (isRecord(value.input) || Array.isArray(value.input)) &&
    Object.hasOwn(value, "expectedOutput")
  );
}

export async function POST(request: Request) {
  const parsedRequest = await parseRequestBody(request, isInterviewRunRequest);
  if (!parsedRequest.ok) {
    return parsedRequest.response;
  }

  const body = parsedRequest.value;
  const languageError = validateInterviewLanguage(body.language);
  if (languageError) {
    return languageError;
  }

  try {
    const auth = await authenticateInterviewRequest();
    if (!auth.ok) {
      return auth.response;
    }

    const problemConfig = await loadProblemExecutionConfig(
      auth.value.supabase,
      body.problemId,
    );
    if (!problemConfig.ok) {
      return problemConfig.response;
    }

    const result = await executePython({
      operation: "test",
      problemId: body.problemId,
      sourceCode: body.sourceCode,
      className: problemConfig.value.class_name,
      functionName: problemConfig.value.function_name,
      testCase: {
        input: body.input,
        expectedOutput: body.expectedOutput,
      },
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("Failed to run interview test case:", error);
    return NextResponse.json(
      {
        error: {
          code: "EXECUTION_FAILED",
          message: "Failed to run code.",
        },
      },
      { status: 500 },
    );
  }
}
