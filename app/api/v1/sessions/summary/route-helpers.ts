import { isRecord } from "@/features/interview/utils/is-record";
import type { SessionPerformanceSummary } from "@/features/interview/types";

function parseNumericValue(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value !== "string" || value.trim() === "") {
    return null;
  }

  const parsedValue = Number(value);
  return Number.isFinite(parsedValue) ? parsedValue : null;
}

export function parseSessionPerformanceSummary(
  data: unknown,
): SessionPerformanceSummary | null {
  const summaryRow =
    Array.isArray(data) && data.length === 1 && isRecord(data[0])
      ? data[0]
      : null;
  const completedSessions = parseNumericValue(
    summaryRow?.completed_sessions,
  );
  const averageScore = parseNumericValue(summaryRow?.average_score);
  const passRate = parseNumericValue(summaryRow?.pass_rate);

  if (
    completedSessions === null ||
    !Number.isInteger(completedSessions) ||
    completedSessions < 0 ||
    averageScore === null ||
    averageScore < 0 ||
    averageScore > 100 ||
    passRate === null ||
    passRate < 0 ||
    passRate > 100
  ) {
    return null;
  }

  return { completedSessions, averageScore, passRate };
}
