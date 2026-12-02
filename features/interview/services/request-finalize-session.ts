interface FinalizationResult {
  sessionId: string;
  status: "completed";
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
  const response = await fetch(
    `/api/v1/sessions/${encodeURIComponent(sessionId)}/finalize`,
    { method: "POST" },
  );
  const responseBody = await response.text();

  let result: unknown;
  try {
    result = responseBody ? JSON.parse(responseBody) : null;
  } catch {
    throw new Error(
      `Session finalization API returned a non-JSON response (HTTP ${response.status}).`,
    );
  }

  if (!response.ok) {
    const errorMessage = isRecord(result) ? result.error : undefined;
    throw new Error(
      typeof errorMessage === "string"
        ? errorMessage
        : `Failed to finalize assessment (HTTP ${response.status}).`,
    );
  }

  if (!isFinalizationResult(result)) {
    throw new Error("Session finalization API returned an invalid response.");
  }

  return result;
}
