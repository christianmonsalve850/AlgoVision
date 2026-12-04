"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ExecutionStatus } from "@/features/practice/problem-page/types";
import type { SubmissionResult } from "@/features/practice/problem-page/types";
import type { Language } from "@/features/practice/problem-page/problem/types";
import type { ProblemDescription } from "@/features/interview/assessment/types";
import { useProblemSubmitter } from "@/features/interview/assessment/hooks/use-problem-submitter";
import {
  selectHasIncorrectSubmission,
  selectUnsubmittedProblemCount,
  useAssessmentStore,
} from "@/features/interview/assessment/stores/use-assessment-store";

interface UseAssessmentSubmissionsOptions {
  sessionId: string;
  problems: Pick<ProblemDescription, "id">[];
  currentProblemId: string;
  problemOrderIndex: number;
  language: Language;
  code: string;
}

export function useAssessmentSubmissions({
  sessionId,
  problems,
  currentProblemId,
  problemOrderIndex,
  language,
  code,
}: UseAssessmentSubmissionsOptions) {
  const router = useRouter();
  const [executionStatus, setExecutionStatus] =
    useState<ExecutionStatus>("idle");
  const [submissionStatus, setSubmissionStatus] = useState<
    "success" | "failure" | null
  >(null);
  const [submissionRefreshKey, setSubmissionRefreshKey] = useState(0);
  const [isAssessmentStateReady, setIsAssessmentStateReady] = useState(false);

  const problemIds = useMemo(() => problems.map(({ id }) => id), [problems]);
  const initializeAssessment = useAssessmentStore(
    (state) => state.initializeAssessment,
  );
  const setProblemSubmission = useAssessmentStore(
    (state) => state.setProblemSubmission,
  );
  const unsubmittedProblemCount = useAssessmentStore(
    selectUnsubmittedProblemCount,
  );
  const hasIncorrectSubmission = useAssessmentStore(
    selectHasIncorrectSubmission,
  );

  useEffect(() => {
    let isActive = true;
    setIsAssessmentStateReady(false);

    void Promise.resolve(useAssessmentStore.persist.rehydrate())
      .then(() => {
        if (isActive) {
          initializeAssessment(sessionId, problemIds);
          setIsAssessmentStateReady(true);
        }
      })
      .catch((error: unknown) => {
        console.error("Failed to restore assessment submissions:", error);
        if (isActive) {
          initializeAssessment(sessionId, problemIds);
          setIsAssessmentStateReady(true);
        }
      });

    return () => {
      isActive = false;
    };
  }, [initializeAssessment, problemIds, sessionId]);

  const { submit } = useProblemSubmitter({
    sessionId,
    problemOrderIndex,
    problemId: currentProblemId,
    language,
    code,
    setExecutionStatus,
    onSubmitStart: () => {
      setSubmissionStatus(null);
      if (currentProblemId) {
        setProblemSubmission(currentProblemId, { status: "submitting" });
      }
    },
    onSubmitEnd: (result: SubmissionResult) => {
      setSubmissionStatus(result.success ? "success" : "failure");
      if (currentProblemId) {
        setProblemSubmission(
          currentProblemId,
          result.recorded && result.executionId
            ? {
                status: "submitted",
                executionId: result.executionId,
                verdict: result.verdict ?? "Unknown",
                passed: result.passed ?? 0,
                total: result.total ?? 0,
              }
            : {
                status: "error",
                message: result.error ?? "Submission could not be recorded.",
              },
        );
      }
      if (result.recorded) {
        setSubmissionRefreshKey((key) => key + 1);
      }
    },
  });

  useEffect(() => {
    if (submissionRefreshKey > 0) {
      router.refresh();
    }
  }, [router, submissionRefreshKey]);

  return {
    submit,
    submissionStatus,
    clearSubmissionStatus: () => setSubmissionStatus(null),
    isSubmitting: executionStatus === "submitting",
    isAssessmentStateReady,
    unsubmittedProblemCount,
    hasIncorrectSubmission,
  };
}
