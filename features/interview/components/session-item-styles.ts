import { CircleAlert, CircleCheck, XCircle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type {
  Difficulty,
  InterviewResult,
} from "@/features/interview/types";

export const difficultyClasses: Record<Difficulty, string> = {
  Easy: "text-difficulty-easy-foreground font-semibold",
  Medium: "text-difficulty-medium-foreground font-semibold",
  Hard: "text-difficulty-hard-foreground font-semibold",
};

export const resultStyles: Record<
  InterviewResult,
  { icon: LucideIcon; iconClass: string; badgeClass: string; labelClass: string }
> = {
  Passed: {
    icon: CircleCheck,
    iconClass: "size-5 stroke-3 text-emerald-700 dark:text-emerald-400",
    badgeClass: "rounded-full bg-emerald-500/10 dark:bg-emerald-500/20 px-3 py-1",
    labelClass: "text-emerald-700 dark:text-emerald-400 font-semibold",
  },
  Partial: {
    icon: CircleAlert,
    iconClass: "size-5 stroke-3 text-amber-700 dark:text-amber-400",
    badgeClass: "rounded-full bg-amber-500/10 dark:bg-amber-500/20 px-3 py-1",
    labelClass: "text-amber-700 dark:text-amber-400 font-semibold",
  },
  Failed: {
    icon: XCircle,
    iconClass: "size-5 stroke-3 text-red-700 dark:text-red-400",
    badgeClass: "rounded-full bg-red-500/10 dark:bg-red-500/20 px-3 py-1",
    labelClass: "text-red-700 dark:text-red-400 font-semibold",
  },
};
