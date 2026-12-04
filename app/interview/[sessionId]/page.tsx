import AssessmentSession from "@/features/interview/assessment/components/AssessmentSession";
import { notFound } from "next/navigation";
import { loadAssessmentSessionPage } from "@/features/interview/assessment/services/load-assessment-session-page";

type InterviewSessionProps = {
  params: Promise<{ sessionId: string }>;
};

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
