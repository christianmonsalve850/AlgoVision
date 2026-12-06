"use client";

import {
  Trophy,
  LayoutDashboard,
  Target,
  Video,
  ArrowLeft,
} from "lucide-react";
import { useRouter } from "next/navigation";
import type { AssessmentSessionResults } from "@/features/interview/assessment/types";

export default function Results({
  sessionId,
  status,
  score,
  difficulty,
  duration,
  problemsSolved,
  totalProblems,
}: AssessmentSessionResults) {
  const router = useRouter();

  const result =
    score >= 70
      ? {
          label: "Passed",
          message: "You met the interview benchmark.",
          iconClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
          badgeClass:
            "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
        }
      : score >= 40
        ? {
            label: "Partial",
            message: "A solid start with room to strengthen your solution.",
            iconClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
            badgeClass:
              "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300",
          }
        : {
            label: "Failed",
            message: "Review the core pattern, then try another round.",
            iconClass: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
            badgeClass:
              "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300",
          };

  return (
    <div className="min-h-screen bg-background px-5 py-8 sm:px-6 sm:py-14">
      <main className="mx-auto max-w-4xl">
        <button
          type="button"
          onClick={() => router.push("/interview")}
          className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to Interview
        </button>

        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="border-b border-border px-6 py-8 sm:px-10 sm:py-10">
            <div className="flex flex-col gap-7 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-4">
                <div
                  className={`grid size-14 shrink-0 place-items-center rounded-2xl ${result.iconClass}`}
                >
                  <Trophy className="size-7" />
                </div>
                <div>
                  <div className="mb-2 flex flex-wrap items-center gap-3">
                    <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                      Interview complete
                    </p>
                    <span
                      className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${result.badgeClass}`}
                    >
                      {result.label}
                    </span>
                  </div>
                  <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                    Assessment results
                  </h1>
                  <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                    {result.message}
                  </p>
                </div>
              </div>

              <div className="shrink-0 sm:text-right">
                <div className="font-mono text-6xl font-semibold tracking-tighter sm:text-7xl">
                  {score}
                  <span className="text-2xl text-muted-foreground ml-1">%</span>
                </div>
                <p className="mt-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Final score
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-px bg-border sm:grid-cols-3">
            {[
              ["Difficulty", difficulty],
              ["Duration", `${duration} min`],
              ["Problems solved", `${problemsSolved} of ${totalProblems}`],
            ].map(([label, value]) => (
              <div key={label} className="bg-card px-6 py-5 sm:px-8">
                <div className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {label}
                </div>
                <div className="text-lg font-semibold">{value}</div>
              </div>
            ))}
          </div>

          <div className="px-6 py-7 sm:px-10 sm:py-8">
            <div className="mb-5">
              <h2 className="text-lg font-semibold">
                What would you like to do next?
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Keep your momentum going with another interview or targeted
                practice.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => router.push("/interview")}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-center text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                <Video className="size-4" />
                Start Another Interview
              </button>
              <button
                type="button"
                onClick={() => router.push("/practice")}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 text-center text-sm font-semibold transition-colors hover:bg-muted"
              >
                <Target className="size-4" />
                Review Problems
              </button>
              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 text-center text-sm font-semibold transition-colors hover:bg-muted"
              >
                <LayoutDashboard className="size-4" />
                View Overview
              </button>
            </div>
          </div>
        </section>

        <p className="mt-5 text-center text-xs text-muted-foreground">
          Session {sessionId} ·{" "}
          {status === "timed_out"
            ? "Auto-submitted when time ended"
            : "Submitted successfully"}
        </p>
      </main>
    </div>
  );
}
