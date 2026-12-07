"use client";

import { useEffect, useState } from "react";
import SessionItem from "@/features/interview/components/session-item";
import { requestRecentSessions } from "@/features/interview/services/request-recent-sessions";
import type { Session } from "@/features/interview/types";

export default function RecentSessions() {
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let isActive = true;

    void requestRecentSessions()
      .then((recentSessions) => {
        if (isActive) {
          setSessions(recentSessions);
        }
      })
      .catch((requestError: unknown) => {
        console.error("Failed to load recent sessions:", requestError);
        if (isActive) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Could not load recent sessions.",
          );
        }
      });

    return () => {
      isActive = false;
    };
  }, [retryCount]);

  return (
    <div className="border border-border p-6 rounded-lg">
      <div className="flex flex-col gap-6">
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Recent Sessions
        </h2>
        <div className="flex flex-col gap-3">
          {error ? (
            <div>
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setSessions(null);
                  setRetryCount((count) => count + 1);
                }}
                className="mt-3 rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted"
              >
                Try again
              </button>
            </div>
          ) : sessions === null ? (
            <p
              aria-busy="true"
              className="text-sm text-muted-foreground"
            >
              Loading recent sessions...
            </p>
          ) : sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No completed or timed-out sessions yet.
            </p>
          ) : (
            sessions.map((session) => (
              <SessionItem key={session.sessionId} {...session} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
