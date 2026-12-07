"use client";

import { useEffect, useState } from "react";
import PerformanceOverview from "@/features/interview/components/performance-overview";
import ScoreDistribution from "@/features/interview/components/score-distribution";
import { requestSessionPerformanceSummary } from "@/features/interview/services/request-session-performance-summary";
import type { SessionPerformanceSummary } from "@/features/interview/types";

export default function SessionPerformanceDashboard() {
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

  const isLoading = summary === null && error === null;

  return (
    <>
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
      <PerformanceOverview summary={summary} isLoading={isLoading} />
      <ScoreDistribution summary={summary} isLoading={isLoading} />
    </>
  );
}
