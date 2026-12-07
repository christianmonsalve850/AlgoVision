"use client";

import { useRouter } from "next/navigation";
import type { Difficulty, Session } from "@/features/interview/types";
import {
  difficultyClasses,
  resultStyles,
} from "@/features/interview/components/session-item-styles";

function isDifficulty(value: string): value is Difficulty {
  return value === "Easy" || value === "Medium" || value === "Hard";
}

export default function SessionItem({
  sessionId,
  status,
  difficulty,
  duration,
  date,
  problemsSolved,
  totalProblems,
  score,
  result,
}: Session) {
  const router = useRouter();
  const { icon: ResultIcon, iconClass, badgeClass, labelClass } =
    resultStyles[result];
  const difficultyClass = isDifficulty(difficulty)
    ? difficultyClasses[difficulty]
    : "text-muted-foreground font-semibold";

  return (
    <button
      type="button"
      onClick={() => router.push(`/interview/${sessionId}/results`)}
      className="flex w-full items-center justify-between rounded-lg bg-muted p-5 text-left transition-colors hover:bg-muted/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex items-center gap-3">
        <ResultIcon className={iconClass} />
        <span className="flex flex-col">
          <span className="flex flex-wrap items-center gap-x-1">
            <span className={difficultyClass}>{difficulty}</span>
            <span className="font-medium text-muted-foreground">
              {" "}
              · {duration}m ·{" "}
              {date.toLocaleString("en-US", { month: "short" })}{" "}
              {date.getDate()}
            </span>
            {status === "timed_out" && (
              <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                Timed out
              </span>
            )}
          </span>
          <span className="font-medium text-muted-foreground">
            {problemsSolved}/{totalProblems} problems solved · Score {score}%
          </span>
        </span>
      </span>
      <span className={badgeClass}>
        <span className={labelClass}>{result}</span>
      </span>
    </button>
  );
}