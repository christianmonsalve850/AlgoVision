function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getErrorMessage(value: unknown): string | undefined {
  if (!isRecord(value)) {
    return undefined;
  }

  if (typeof value.error === "string") {
    return value.error;
  }

  if (isRecord(value.error) && typeof value.error.message === "string") {
    return value.error.message;
  }

  return typeof value.message === "string" ? value.message : undefined;
}

interface RequestJsonOptions {
  context: string;
  formatHttpError?: (response: Response, body: unknown) => string;
  onHttpError?: (response: Response, body: unknown) => void;
  includeBodyInParseError?: boolean;
}

export async function requestJson(
  input: RequestInfo | URL,
  init: RequestInit,
  options: RequestJsonOptions,
): Promise<unknown> {
  let response: Response;

  try {
    response = await fetch(input, init);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Network error";
    throw new Error(`${options.context} request failed: ${message}`, {
      cause: error,
    });
  }

  let responseBody: string;
  try {
    responseBody = await response.text();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    throw new Error(
      `${options.context} response body could not be read (HTTP ${response.status}): ${message}`,
      { cause: error },
    );
  }

  let result: unknown;

  try {
    result = responseBody ? JSON.parse(responseBody) : null;
  } catch {
    const body =
      options.includeBodyInParseError !== false
        ? `: ${responseBody || "empty response body"}`
        : "";
    throw new Error(
      `${options.context} returned a non-JSON response (HTTP ${response.status})${body}`,
    );
  }

  if (!response.ok) {
    options.onHttpError?.(response, result);
    throw new Error(
      options.formatHttpError?.(response, result) ??
        `${options.context} request failed (HTTP ${response.status}): ${
          (getErrorMessage(result) ?? response.statusText) || "Unknown error"
        }`,
    );
  }

  return result;
}
