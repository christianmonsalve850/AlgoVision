import type { InterviewSessionProps } from "@/app/types/api-types";
import AssessmentResultsLoader from "@/features/interview/assessment/components/AssessmentResultsLoader";

export default async function ResultsSessionPage({
  params,
}: InterviewSessionProps) {
  const { sessionId } = await params;

  return <AssessmentResultsLoader key={sessionId} sessionId={sessionId} />;
}