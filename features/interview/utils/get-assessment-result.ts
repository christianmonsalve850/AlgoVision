import type { InterviewResult } from "@/features/interview/types";

interface AssessmentResult {
  label: InterviewResult;
  message: string;
  iconClass: string;
  badgeClass: string;
}

const assessmentResults: Record<InterviewResult, AssessmentResult> = {
  Passed: {
    label: "Passed",
    message: "You met the interview benchmark.",
    iconClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    badgeClass:
      "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  Partial: {
    label: "Partial",
    message: "A solid start with room to strengthen your solution.",
    iconClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    badgeClass:
      "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  Failed: {
    label: "Failed",
    message: "Review the core pattern, then try another round.",
    iconClass: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
    badgeClass:
      "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300",
  },
};

export function getAssessmentResult(score: number): AssessmentResult {
  if (score >= 70) {
    return assessmentResults.Passed;
  }

  if (score >= 40) {
    return assessmentResults.Partial;
  }

  return assessmentResults.Failed;
}
