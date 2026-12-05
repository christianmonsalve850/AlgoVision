import { requestJson } from "@/features/interview/services/request-json";
import { isRecord } from "@/features/interview/utils/is-record";

interface FinalizationResult {
  sessionId: string;
  status: "completed";
  submittedCount: number;
  unsubmittedCount: number;
  score: number;
  alreadyFinalized: boolean;
}

function isFinalizationResult(value: unknown): value is FinalizationResult {
  return (
    isRecord(value) &&
    typeof value.sessionId === "string" &&
    value.status === "completed" &&
    typeof value.submittedCount === "number" &&
    typeof value.unsubmittedCount === "number" &&
    typeof value.score === "number" &&
    typeof value.alreadyFinalized === "boolean"
  );
}

export async function requestFinalizeSession(
  sessionId: string,
): Promise<FinalizationResult> {
  const result = await requestJson(
    `/api/v1/sessions/${encodeURIComponent(sessionId)}/finalize`,
    { method: "POST" },
    {
      context: "Session finalization API",
      formatHttpError: (response, body) => {
        const errorMessage = isRecord(body) ? body.error : undefined;
        return typeof errorMessage === "string"
          ? errorMessage
          : `Failed to finalize assessment (HTTP ${response.status}).`;
      },
      includeBodyInParseError: false,
    },
  );

  if (!isFinalizationResult(result)) {
    throw new Error("Session finalization API returned an invalid response.");
  }

  return result;
}
