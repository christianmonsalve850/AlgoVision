export const VALID_DIFFICULTIES = ["Easy", "Medium", "Hard"] as const;
export type Difficulty = (typeof VALID_DIFFICULTIES)[number];

export const VALID_DURATIONS = [15, 30, 45, 60] as const;
export type Duration = (typeof VALID_DURATIONS)[number];

export const VALID_PROBLEM_COUNTS = [1, 2, 3] as const;
export type ProblemCount = (typeof VALID_PROBLEM_COUNTS)[number];

export function isValidDuration(value: unknown): value is Duration {
  return VALID_DURATIONS.some((duration) => duration === value);
}

export function isValidProblemCount(value: unknown): value is ProblemCount {
  return VALID_PROBLEM_COUNTS.some((count) => count === value);
}
