"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useEditorSettings } from "@/components/code-editor/hooks/use-editor-settings";
import { AssessmentNav } from "@/features/interview/assessment/components/AssessmentNav";
import QuitAssessmentModal from "@/features/interview/assessment/components/QuitAssessmentModal";
import FinishAssessmentModal from "@/features/interview/assessment/components/FinishAssessmentModal";
import AssessmentBody from "@/features/interview/assessment/components/AssessmentBody";
import type { AssessmentSessionProps } from "@/features/interview/assessment/types";
import Footer from "@/features/interview/assessment/components/Footer";
import {
  requestAbandonSession,
  requestTimeoutSession,
} from "@/features/interview/services/request-abandon-session";
import EditorSettingsModal from "@/components/code-editor/EditorSettingsModal";
import { useProblemSubmitter } from "@/features/interview/assessment/hooks/use-problem-submitter";
import type { ExecutionStatus } from "@/features/practice/problem-page/types";
import { useAssessmentEditor } from "@/features/interview/assessment/hooks/use-assessment-editor";
import { SubmissionOverlay } from "@/features/practice/problem-page/code-editor/components/submission-overlay";
import {
  selectHasIncorrectSubmission,
  selectUnsubmittedProblemCount,
  useAssessmentStore,
} from "@/features/interview/assessment/stores/use-assessment-store";

const EMPTY_STARTER_CODE_MAP = {};

export default function AssessmentSession({
  sessionId,
  sessionStartDate,
  language,
  duration,
  difficulties,
  problems,
  starterCodeMaps,
}: AssessmentSessionProps) {
  const router = useRouter();
  const [quitOpen, setQuitOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [currentProblemIndex, setCurrentProblemIndex] = useState(0);
  const [isAbandoning, setIsAbandoning] = useState(false);
  const [abandonError, setAbandonError] = useState<string | null>(null);
  const [runRequest, setRunRequest] = useState(0);
  const [isExecutionRunning, setIsExecutionRunning] = useState(false);
  const [executionStatus, setExecutionStatus] =
    useState<ExecutionStatus>("idle");
  const [submissionStatus, setSubmissionStatus] = useState<
    "success" | "failure" | null
  >(null);
  const [submissionRefreshKey, setSubmissionRefreshKey] = useState(0);

  const problemIds = useMemo(() => problems.map(({ id }) => id), [problems]);
  const initializeAssessment = useAssessmentStore(
    (state) => state.initializeAssessment,
  );
  const setProblemSubmission = useAssessmentStore(
    (state) => state.setProblemSubmission,
  );
  const resetAssessment = useAssessmentStore(
    (state) => state.resetAssessment,
  );
  const unsubmittedProblemCount = useAssessmentStore(
    selectUnsubmittedProblemCount,
  );
  const hasIncorrectSubmission = useAssessmentStore(
    selectHasIncorrectSubmission,
  );

  useEffect(() => {
    initializeAssessment(sessionId, problemIds);
  }, [initializeAssessment, problemIds, sessionId]);

  const currentProblem = problems[currentProblemIndex];
  const {
    code,
    handleReset,
    handleEditorChange,
  } = useAssessmentEditor({
    sessionId,
    problemId: currentProblem?.id ?? "",
    language,
    starterCodeMap: currentProblem
      ? starterCodeMaps[currentProblem.id] ?? EMPTY_STARTER_CODE_MAP
      : EMPTY_STARTER_CODE_MAP,
  });

  const { submit } = useProblemSubmitter({
    sessionId,
    problemOrderIndex: currentProblemIndex,
    problemId: currentProblem?.id ?? "",
    language,
    code,
    setExecutionStatus,
    onSubmitStart: () => {
      setSubmissionStatus(null);
      if (currentProblem) {
        setProblemSubmission(currentProblem.id, { status: "submitting" });
      }
    },
    onSubmitEnd: (result) => {
      setSubmissionStatus(result.success ? "success" : "failure");
      if (currentProblem) {
        setProblemSubmission(
          currentProblem.id,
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

  const [settingsOpen, setSettingsOpen] = useState(false);
  const {
    settings: editorSettings,
    setFontSize,
    setMinimapEnabled,
    setLineNumbersEnabled,
    setWordWrapEnabled,
  } = useEditorSettings();

  const abandonAssessment = async () => {
    if (isAbandoning) {
      return;
    }

    setIsAbandoning(true);
    setAbandonError(null);

    try {
      await requestAbandonSession(sessionId);
      resetAssessment();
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
      resetAssessment();
    }
    router.replace("/interview");
  }, [router, sessionId]);

  const finishAssessment = async () => {
    resetAssessment();

    router.replace("/interview");
  };

  return (
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden">
      <SubmissionOverlay
        status={submissionStatus}
        onClose={() => setSubmissionStatus(null)}
        durationMs={2000}
      />
      <AssessmentNav
        onQuitOpen={() => setQuitOpen(true)}
        onFinishOpen={() => setFinishOpen(true)}
        initialTimeMinutes={duration}
        difficulties={difficulties}
        sessionStartDate={sessionStartDate}
        onExpire={timeoutAssessment}
      />
      <AssessmentBody
        language={language}
        problems={problems}
        currentProblemIndex={currentProblemIndex}
        code={code}
        onCodeChange={handleEditorChange}
        onCodeReset={handleReset}
        editorSettings={editorSettings}
        runRequest={runRequest}
        onExecutionRunningChange={setIsExecutionRunning}
        onSettingsOpen={() => setSettingsOpen(true)}
      />
      <Footer
        currentProblemIndex={currentProblemIndex}
        problemCount={problems.length}
        onProblemChange={setCurrentProblemIndex}
        onRun={() => setRunRequest((request) => request + 1)}
        onSubmit={() => void submit()}
        isRunning={isExecutionRunning}
        isSubmitting={executionStatus === "submitting"}
      />
      <QuitAssessmentModal
        open={quitOpen}
        onCancel={() => setQuitOpen(false)}
        onConfirm={abandonAssessment}
        isSubmitting={isAbandoning}
        error={abandonError}
      />
      <FinishAssessmentModal
        open={finishOpen}
        problemCount={unsubmittedProblemCount}
        hasIncorrectSubmission={hasIncorrectSubmission}
        onCancel={() => setFinishOpen(false)}
        onConfirm={finishAssessment}
      />
      <EditorSettingsModal
        open={settingsOpen}
        mode="interview"
        fontSize={editorSettings.fontSize}
        onFontSizeChange={setFontSize}
        minimapEnabled={editorSettings.minimapEnabled}
        onMinimapChange={setMinimapEnabled}
        lineNumbersEnabled={editorSettings.lineNumbersEnabled}
        onLineNumbersChange={setLineNumbersEnabled}
        wordWrapEnabled={editorSettings.wordWrapEnabled}
        onWordWrapChange={setWordWrapEnabled}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
