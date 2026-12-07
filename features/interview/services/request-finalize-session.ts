import { requestJson } from "@/features/interview/services/request-json";
import { isRecord } from "@/features/interview/utils/is-record";

interface FinalizationResult {
  sessionId: string;
  status: "completed" | "timed_out";
  submittedCount: number;
  unsubmittedCount: number;
  score: number;
  alreadyFinalized: boolean;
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
