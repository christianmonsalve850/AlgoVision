
import InterviewHeader from "@/features/interview/components/interview-header";
import StartMockInterview from "@/features/interview/components/start-mock-interview";
import PerformanceOverview from "@/features/interview/components/performance-overview";
import ScoreDistribution from "@/features/interview/components/score-distribution";
import InterviewTips from "@/features/interview/components/interview-tips";
import RecentSessions from "@/features/interview/components/recent-sessions";
import type { Session } from "@/features/interview/types";

const mockSessions = [
  {
    difficulty: "Medium",
    duration: 30,
    date: new Date("2026-10-28"),
    problemsSolved: 2,
    score: 85,
    result: "Passed",
  },
  {
    difficulty: "Hard",
    duration: 60,
    date: new Date("2026-10-26"),
    problemsSolved: 2,
    score: 70,
    result: "Passed",
  },
  {
    difficulty: "Easy",
    duration: 15,
    date: new Date("2026-10-24"),
    problemsSolved: 2,
    score: 100,
    result: "Partial",
  },
  {
    difficulty: "Medium",
    duration: 45,
    date: new Date("2026-10-22"),
    problemsSolved: 2,
    score: 40,
    result: "Failed",
  },
] satisfies Session[];

export default function Interview() {
  return (
    <main className="flex min-h-[calc(100vh-4rem)] flex-col bg-background p-10 gap-5">
      <InterviewHeader />
      <div className="flex flex-3 justify-around gap-8">
        <div className="flex flex-col gap-8 flex-2">
          <StartMockInterview />
          <RecentSessions sessions={mockSessions} />
        </div>
        <div className="flex flex-col gap-8 flex-1">
          <PerformanceOverview />
          <ScoreDistribution />
          <InterviewTips />
        </div>
      </div>
    </main>
  );
}