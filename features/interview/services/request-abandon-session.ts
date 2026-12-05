import { requestJson } from "@/features/interview/services/request-json";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function requestSessionStatus(
  sessionId: string,
  status: "abandoned" | "timed_out",
): Promise<void> {
  await requestJson(
    `/api/v1/sessions/${encodeURIComponent(sessionId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    },
    {
      context: "Session API",
      formatHttpError: (response, result) => {
        const errorMessage = isRecord(result) ? result.error : undefined;
        return typeof errorMessage === "string"
          ? errorMessage
          : `Failed to update assessment session status (HTTP ${response.status}).`;
      },
      includeBodyInParseError: false,
    },
  );
}

export async function requestAbandonSession(sessionId: string): Promise<void> {
  await requestSessionStatus(sessionId, "abandoned");
}

export async function requestTimeoutSession(sessionId: string): Promise<void> {
  await requestSessionStatus(sessionId, "timed_out");
}
