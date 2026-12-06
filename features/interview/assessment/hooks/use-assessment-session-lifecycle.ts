"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import {
  requestAbandonSession,
  requestTimeoutSession,
} from "@/features/interview/services/request-abandon-session";
import { requestFinalizeSession } from "@/features/interview/services/request-finalize-session";
import { clearAssessmentSessionData } from "@/features/interview/assessment/stores/use-assessment-store";

interface UseAssessmentSessionLifecycleOptions {
  sessionId: string;
}

export function useAssessmentSessionLifecycle({
  sessionId,
}: UseAssessmentSessionLifecycleOptions) {
  const router = useRouter();
  const [isAbandoning, setIsAbandoning] = useState(false);
  const [abandonError, setAbandonError] = useState<string | null>(null);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);

  const abandonAssessment = async () => {
    if (isAbandoning) {
      return;
    }

    setIsAbandoning(true);
    setAbandonError(null);

    try {
      await requestAbandonSession(sessionId);
      try {
        await clearAssessmentSessionData(sessionId);
      } catch (error) {
        console.error("Failed to clear abandoned assessment data:", error);
      }
      router.replace("/interview");
    } catch (error) {
      console.error("Failed to abandon assessment:", error);
      setAbandonError(
        error instanceof Error
          ? error.message
          : "Could not quit the assessment. Please try again.",
      );
      setIsAbandoning(false);
    }
  };

  const timeoutAssessment = useCallback(async () => {
    try {
      await requestTimeoutSession(sessionId);
    } catch (error) {
      console.error("Failed to mark assessment session as timed out:", error);
    } finally {
      try {
        await clearAssessmentSessionData(sessionId);
      } catch (error) {
        console.error("Failed to clear timed-out assessment data:", error);
      }
      router.replace("/interview");
    }
  }, [router, sessionId]);

  const finishAssessment = async () => {
    if (isFinalizing) {
      return;
    }

    setIsFinalizing(true);
    setFinishError(null);

    try {
      await requestFinalizeSession(sessionId);
      await clearAssessmentSessionData(sessionId);
      router.replace(`/interview/${sessionId}/results`);
    } catch (error) {
      console.error("Failed to finalize assessment:", error);
      setFinishError(
        error instanceof Error
          ? error.message
          : "Could not finish the assessment. Please try again.",
      );
      setIsFinalizing(false);
    }
  };

  return {
    abandonAssessment,
    timeoutAssessment,
    finishAssessment,
    isAbandoning,
    abandonError,
    isFinalizing,
    finishError,
  };
}
