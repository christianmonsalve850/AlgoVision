import type { SessionPerformanceSummary } from "@/features/interview/types";

type NumericRpcValue = number | string;

export interface SessionPerformanceSummaryRpcRow {
  completed_sessions: NumericRpcValue;
  average_score: NumericRpcValue;
  pass_rate: NumericRpcValue;
  passed_sessions: NumericRpcValue;
  partial_sessions: NumericRpcValue;
  failed_sessions: NumericRpcValue;
}

function parseNumericValue(value: NumericRpcValue): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (value.trim() === "") {
    return null;
  }

  const parsedValue = Number(value);
  return Number.isFinite(parsedValue) ? parsedValue : null;
}

export function parseSessionPerformanceSummary(
  data: SessionPerformanceSummaryRpcRow[] | null,
): SessionPerformanceSummary | null {
  const summaryRow = data?.length === 1 ? data[0] : null;
  if (!summaryRow) {
    return null;
  }

  const completedSessions = parseNumericValue(summaryRow.completed_sessions);
  const averageScore = parseNumericValue(summaryRow.average_score);
  const passRate = parseNumericValue(summaryRow.pass_rate);
  const passedSessions = parseNumericValue(summaryRow.passed_sessions);
  const partialSessions = parseNumericValue(summaryRow.partial_sessions);
  const failedSessions = parseNumericValue(summaryRow.failed_sessions);

  if (
    completedSessions === null ||
    !Number.isInteger(completedSessions) ||
    completedSessions < 0 ||
    passedSessions === null ||
    !Number.isInteger(passedSessions) ||
    passedSessions < 0 ||
    partialSessions === null ||
    !Number.isInteger(partialSessions) ||
    partialSessions < 0 ||
    failedSessions === null ||
    !Number.isInteger(failedSessions) ||
    failedSessions < 0 ||
    passedSessions + partialSessions + failedSessions !== completedSessions ||
    averageScore === null ||
    averageScore < 0 ||
    averageScore > 100 ||
    passRate === null ||
    passRate < 0 ||
    passRate > 100
  ) {
    return null;
  }

  return {
    completedSessions,
    averageScore,
    passRate,
    passedSessions,
    partialSessions,
    failedSessions,
  };
}
