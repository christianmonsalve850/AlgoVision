import AssessmentSession from "@/features/interview/assessment/components/AssessmentSession";
import type { InterviewSessionProps } from "@/app/types/api-types";
import { notFound } from "next/navigation";
import { loadAssessmentSessionPage } from "@/features/interview/assessment/services/load-assessment-session-page";

export default async function InterviewSessionPage({
  params,
}: InterviewSessionProps) {
  const { sessionId } = await params;
  const assessment = await loadAssessmentSessionPage(sessionId);
  if (!assessment) {
    notFound();
  }

  return <AssessmentSession {...assessment} />;
}
