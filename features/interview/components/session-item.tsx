import type { Session } from "@/features/interview/types";
import {
  difficultyClasses,
  resultStyles,
} from "@/features/interview/components/session-item-styles";

export default function SessionItem({
    difficulty,
    duration,
    date,
    problemsSolved,
    score,
    result,
} : Session) {
    const { icon: ResultIcon, iconClass, badgeClass, labelClass } = resultStyles[result];

    return(
        <div className="flex items-center justify-between p-5 bg-muted rounded-lg">
            <div className="flex gap-3 items-center">
                <ResultIcon className={iconClass} />
                <div className="flex flex-col">
                    <div className="">
                        <span className={difficultyClasses[difficulty]}>{difficulty}</span>
                        <span className="font-medium text-muted-foreground"> · {duration}m · {date.toLocaleString('en-US', { month: 'short' })} {date.getDate()}</span>
                    </div>
                    <div className="">
                        <span className="font-medium text-muted-foreground">{problemsSolved}/2 problems solved · Score {score}%</span>
                    </div>
                </div>
            </div>
            <div className={badgeClass}>
                <span className={labelClass}>{result}</span>
            </div>
        </div>
    );
}