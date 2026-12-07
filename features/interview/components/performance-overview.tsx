import { ChartColumn } from "lucide-react";
import type { SessionPerformanceSummary } from "@/features/interview/types";

interface PerformanceOverviewProps {
  summary: SessionPerformanceSummary | null;
  isLoading: boolean;
}

export default function PerformanceOverview({
  summary,
  isLoading,
}: PerformanceOverviewProps) {
  return (
    <div
      aria-busy={isLoading}
      className="flex w-full flex-col gap-6 rounded-lg border border-border p-6"
    >
      <div className="flex gap-2">
        <ChartColumn className="text-orange-600" />
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Performance Overview
        </h2>
      </div>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col">
          <span className="text-sm text-muted-foreground font-semibold">
            Completed Sessions
          </span>
          <span className="text-3xl font-semibold">
            {summary?.completedSessions.toLocaleString() ?? "—"}
          </span>
        </div>

        <div className="flex flex-col">
          <span className="text-sm text-muted-foreground font-semibold">
            Average Score
          </span>
          <span className="text-3xl font-semibold text-orange-600">
            {summary ? `${Math.round(summary.averageScore)}%` : "—"}
          </span>
        </div>

        <div className="flex flex-col">
          <span className="text-sm text-muted-foreground font-semibold">
            Pass Rate
          </span>
          <span className="text-3xl font-semibold text-emerald-500">
            {summary ? `${Math.round(summary.passRate)}%` : "—"}
          </span>
        </div>
      </div>
    </div>
  );
}
