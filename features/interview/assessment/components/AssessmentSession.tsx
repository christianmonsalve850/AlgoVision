"use client";

import { useState } from "react";
import { useEditorSettings } from "@/components/code-editor/hooks/use-editor-settings";
import { AssessmentNav } from "@/features/interview/assessment/components/AssessmentNav";
import QuitAssessmentModal from "@/features/interview/assessment/components/QuitAssessmentModal";
import FinishAssessmentModal from "@/features/interview/assessment/components/FinishAssessmentModal";
import AssessmentBody from "@/features/interview/assessment/components/AssessmentBody";
import type { AssessmentSessionProps } from "@/features/interview/assessment/types";
import Footer from "@/features/interview/assessment/components/Footer";
import EditorSettingsModal from "@/components/code-editor/EditorSettingsModal";
import { useAssessmentEditor } from "@/features/interview/assessment/hooks/use-assessment-editor";
import { SubmissionOverlay } from "@/features/practice/problem-page/code-editor/components/submission-overlay";
import { useAssessmentSessionLifecycle } from "@/features/interview/assessment/hooks/use-assessment-session-lifecycle";
import { useAssessmentSubmissions } from "@/features/interview/assessment/hooks/use-assessment-submissions";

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
  const [quitOpen, setQuitOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [currentProblemIndex, setCurrentProblemIndex] = useState(0);
  const [runRequest, setRunRequest] = useState(0);
  const [isExecutionRunning, setIsExecutionRunning] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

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

  const submissions = useAssessmentSubmissions({
    sessionId,
    problems,
    currentProblemId: currentProblem?.id ?? "",
    problemOrderIndex: currentProblemIndex,
    language,
    code,
  });
  const lifecycle = useAssessmentSessionLifecycle({ sessionId });
  const {
    settings: editorSettings,
    setFontSize,
    setMinimapEnabled,
    setLineNumbersEnabled,
    setWordWrapEnabled,
  } = useEditorSettings();

  return (
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden">
      <SubmissionOverlay
        status={submissions.submissionStatus}
        onClose={submissions.clearSubmissionStatus}
        durationMs={2000}
      />
      <AssessmentNav
        onQuitOpen={() => setQuitOpen(true)}
        onFinishOpen={() => setFinishOpen(true)}
        initialTimeMinutes={duration}
        difficulties={difficulties}
        sessionStartDate={sessionStartDate}
        onExpire={lifecycle.timeoutAssessment}
      />
      {lifecycle.timeoutError && (
        <div
          role="alert"
          className="flex items-center justify-center gap-3 border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-sm text-destructive"
        >
          <span>{lifecycle.timeoutError}</span>
          <button
            type="button"
            disabled={lifecycle.isTimingOut}
            onClick={() => void lifecycle.timeoutAssessment()}
            className="font-semibold underline underline-offset-2 disabled:opacity-50"
          >
            {lifecycle.isTimingOut ? "Finalizing..." : "Retry"}
          </button>
        </div>
      )}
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
        onSubmit={() => void submissions.submit()}
        isRunning={isExecutionRunning}
        isSubmitting={submissions.isSubmitting}
      />
      <QuitAssessmentModal
        open={quitOpen}
        onCancel={() => setQuitOpen(false)}
        onConfirm={lifecycle.abandonAssessment}
        isSubmitting={lifecycle.isAbandoning}
        error={lifecycle.abandonError}
      />
      <FinishAssessmentModal
        open={finishOpen && submissions.isAssessmentStateReady}
        problemCount={submissions.unsubmittedProblemCount}
        hasIncorrectSubmission={submissions.hasIncorrectSubmission}
        isSubmitting={lifecycle.isFinalizing}
        error={lifecycle.finishError}
        onCancel={() => setFinishOpen(false)}
        onConfirm={lifecycle.finishAssessment}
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
