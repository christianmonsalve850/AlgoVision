"use client";

import { useEffect, useState } from "react";
import Results from "@/features/interview/assessment/components/Results";
import type { AssessmentSessionResults } from "@/features/interview/assessment/types";
import { requestAssessmentSessionResults } from "@/features/interview/assessment/services/request-assessment-session-results";

interface AssessmentResultsLoaderProps {
  sessionId: string;
}

export default function AssessmentResultsLoader({
  sessionId,
}: AssessmentResultsLoaderProps) {
  const [results, setResults] = useState<AssessmentSessionResults | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let isActive = true;

    void requestAssessmentSessionResults(sessionId)
      .then((sessionResults) => {
        if (isActive) {
          setResults(sessionResults);
        }
      })
      .catch((requestError: unknown) => {
        console.error("Failed to load assessment results:", requestError);
        if (isActive) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Could not load assessment results.",
          );
        }
      });

    return () => {
      isActive = false;
    };
  }, [retryCount, sessionId]);

  if (error) {
    return (
      <main className="mx-auto w-full max-w-5xl p-6 sm:p-10">
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setResults(null);
            setRetryCount((count) => count + 1);
          }}
          className="mt-4 rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
        >
          Try again
        </button>
      </main>
    );
  }

  if (!results) {
    return (
      <main
        aria-busy="true"
        className="mx-auto w-full max-w-5xl p-6 text-sm text-muted-foreground sm:p-10"
      >
        Loading assessment results...
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-5xl p-6 sm:p-10">
      <Results {...results} />
    </main>
  );
}
