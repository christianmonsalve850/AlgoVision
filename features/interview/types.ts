import type { LucideIcon } from "lucide-react";
import type { SupportedLanguage } from "@/features/code-editor/languages";
import type {
  Difficulty,
  Duration,
} from "@/features/interview/constants";

export type {
  Difficulty,
  Duration,
} from "@/features/interview/constants";

export interface InterviewDifficultyProps {
  difficulty: Difficulty;
  subtext: string;
  isSelected: boolean;
  onSelectedDifficulty: () => void;
  difficultyColor?: string;
}

export interface SelectDurationProps {
  icon: LucideIcon;
  duration: Duration;
  selectedDuration: Duration;
  onSelectedDuration: () => void;
}

export interface ReadyToStartProps {
  difficulties: Difficulty[];
  duration: Duration;
  problemCount: number;
  language: SupportedLanguage;
  onStartAssesment?: () => void;
}

export type InterviewResult = "Passed" | "Partial" | "Failed";
export type SessionStatus = "completed" | "timed_out";

export interface Session {
  sessionId: string;
  status: SessionStatus;
  difficulty: string;
  duration: Duration;
  date: Date;
  problemsSolved: number;
  totalProblems: number;
  score: number;
  result: InterviewResult;
}

export interface RecentSessionMetadata {
  sessionId: string;
  status: SessionStatus;
  difficulty: string;
  duration: Duration;
  date: string;
  problemsSolved: number;
  totalProblems: number;
  score: number;
  result: InterviewResult;
}

export interface SessionPerformanceSummary {
  completedSessions: number;
  averageScore: number;
  passRate: number;
  passedSessions: number;
  partialSessions: number;
  failedSessions: number;
}