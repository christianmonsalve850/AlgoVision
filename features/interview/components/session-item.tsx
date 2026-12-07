import type { Difficulty, Session } from "@/features/interview/types";
import {
  difficultyClasses,
  resultStyles,
} from "@/features/interview/components/session-item-styles";

function isDifficulty(value: string): value is Difficulty {
  return value === "Easy" || value === "Medium" || value === "Hard";
}

export default function SessionItem({
  status,
  difficulty,
  duration,
  date,
  problemsSolved,
  totalProblems,
  score,
  result,
}: Session) {
  const { icon: ResultIcon, iconClass, badgeClass, labelClass } =
    resultStyles[result];
  const difficultyClass = isDifficulty(difficulty)
    ? difficultyClasses[difficulty]
    : "text-muted-foreground font-semibold";

  return (
    <div className="flex items-center justify-between rounded-lg bg-muted p-5">
      <div className="flex items-center gap-3">
        <ResultIcon className={iconClass} />
        <div className="flex flex-col">
          <div className="flex flex-wrap items-center gap-x-1">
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
          </div>
          <div className="font-medium text-muted-foreground">
            {problemsSolved}/{totalProblems} problems solved · Score {score}%
          </div>
        </div>
      </div>
      <div className={badgeClass}>
        <span className={labelClass}>{result}</span>
      </div>
    </div>
  );
}