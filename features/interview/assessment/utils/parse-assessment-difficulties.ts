import type { Difficulty } from "@/features/interview/types";
import { VALID_DIFFICULTIES } from "@/features/interview/constants";

export const ASSESSMENT_DIFFICULTIES: readonly Difficulty[] =
  VALID_DIFFICULTIES;

export function isAssessmentDifficulty(
  value: unknown,
): value is Difficulty {
  return ASSESSMENT_DIFFICULTIES.some((difficulty) => difficulty === value);
}

export function parseAssessmentDifficulties(
  value: unknown,
): Difficulty[] | null {
  let parsedValue = value;

  if (typeof parsedValue === "string") {
    try {
      parsedValue = JSON.parse(parsedValue);
    } catch {
      return null;
    }
  }

  if (parsedValue === null) {
    return [];
  }

  return Array.isArray(parsedValue) && parsedValue.every(isAssessmentDifficulty)
    ? parsedValue
    : null;
}
