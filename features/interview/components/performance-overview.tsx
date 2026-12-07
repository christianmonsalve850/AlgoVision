"use client";

import { ChartColumn } from "lucide-react";
import { useEffect, useState } from "react";
import { requestSessionPerformanceSummary } from "@/features/interview/services/request-session-performance-summary";
import type { SessionPerformanceSummary } from "@/features/interview/types";

export default function PerformanceOverview() {
  const [summary, setSummary] = useState<SessionPerformanceSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let isActive = true;

    void requestSessionPerformanceSummary()
      .then((sessionSummary) => {
        if (isActive) {
          setSummary(sessionSummary);
        }
      })
      .catch((requestError: unknown) => {
        console.error("Failed to load session performance summary:", requestError);
        if (isActive) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Could not load session performance summary.",
          );
        }
      });

    return () => {
      isActive = false;
    };
  }, [retryCount]);

  function retry() {
    setError(null);
    setSummary(null);
    setRetryCount((count) => count + 1);
  }

  return (
    <div
      aria-busy={summary === null && error === null}
      className="flex w-full flex-col gap-6 rounded-lg border border-border p-6"
    >
      <div className="flex gap-2">
        <ChartColumn className="text-orange-600" />
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Performance Overview
        </h2>
      </div>
      {error && (
        <div>
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
          <button
            type="button"
            onClick={retry}
            className="mt-2 rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted"
          >
            Try again
          </button>
        </div>
      )}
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
