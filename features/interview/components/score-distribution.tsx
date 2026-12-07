import { Progress } from "@/components/ui/progress";
import type { SessionPerformanceSummary } from "@/features/interview/types";

interface ScoreDistributionProps {
  summary: SessionPerformanceSummary | null;
  isLoading: boolean;
}

export default function ScoreDistribution({
  summary,
  isLoading,
}: ScoreDistributionProps) {
  const distributions = [
    {
      label: "Passed",
      count: summary?.passedSessions ?? null,
      color: "bg-emerald-600 dark:bg-emerald-500",
      labelClass: "text-emerald-700 dark:text-emerald-400",
    },
    {
      label: "Partial",
      count: summary?.partialSessions ?? null,
      color: "bg-amber-600 dark:bg-amber-500",
      labelClass: "text-amber-700 dark:text-amber-400",
    },
    {
      label: "Failed",
      count: summary?.failedSessions ?? null,
      color: "bg-red-600 dark:bg-red-500",
      labelClass: "text-red-700 dark:text-red-400",
    },
  ];

  return (
    <div
      aria-busy={isLoading}
      className="flex w-full flex-col gap-6 rounded-lg border border-border p-6"
    >
      <h2 className="text-xl font-bold tracking-tight text-foreground">
        Score Distribution
      </h2>
      {distributions.map(({ label, count, color, labelClass }) => (
        <div key={label} className="flex flex-col">
          <div className="flex justify-between">
            <span className={`${labelClass} font-semibold`}>{label}</span>
            <span className="font-semibold text-muted-foreground">
              {count?.toLocaleString() ?? "—"}
            </span>
          </div>
          <Progress
            value={
              summary && summary.completedSessions > 0 && count !== null
                ? (count / summary.completedSessions) * 100
                : 0
            }
            color={color}
          />
        </div>
      ))}
    </div>
  );
}
