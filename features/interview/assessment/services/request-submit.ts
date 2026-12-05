import type { SubmissionExecutionSummary } from "@/app/types/api-types";
import { parseSubmissionSummary } from "@/lib/api-response-parsers";
import { requestJson } from "@/features/interview/services/request-json";

interface RequestSubmitOptions {
  sessionId: string;
  problemOrderIndex: number;
  problemId: string;
  language: string;
  code: string;
};

export async function requestSubmit(
  options: RequestSubmitOptions,
): Promise<SubmissionExecutionSummary> {
  const result = await requestJson(
    "/api/v1/interview/submit",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(options),
    },
    {
      context: "Interview execution API",
      onHttpError: (response, body) => {
        console.error("Interview execution API request failed:", {
          status: response.status,
          body,
        });
      },
      formatHttpError: (response) => `HTTP error! status: ${response.status}`,
    },
  );

  return parseSubmissionSummary(result);
}
