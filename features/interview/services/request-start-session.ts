import type { RequestStartSessionOptions, StartSessionResponse } from "@/app/types/api-types";
import { requestJson } from "@/features/interview/services/request-json";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function requestStartSession({
  difficulties,
  duration,
  problemCount,
  language,
}: RequestStartSessionOptions): Promise<StartSessionResponse> {
  const result = await requestJson(
    "/api/v1/sessions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        difficulties,
        duration,
        problemCount,
        language,
      }),
    },
    {
      context: "Session API",
      formatHttpError: (response, body) => {
        const errorBody = isRecord(body) ? body.error : undefined;
        const errorMessage = isRecord(errorBody)
          ? errorBody.message
          : typeof errorBody === "string"
            ? errorBody
            : isRecord(body)
              ? body.message
              : undefined;

        return `Failed to start session (HTTP ${response.status}): ${
          typeof errorMessage === "string"
            ? errorMessage
            : response.statusText || "Unknown error"
        }`;
      },
    },
  );

  if (!isRecord(result) || typeof result.sessionId !== "string") {
    throw new Error("Session API returned an invalid session ID.");
  }

  return { sessionId: result.sessionId };
}
