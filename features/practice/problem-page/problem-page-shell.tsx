"use client";

import { ProblemEditorPanel } from "@/features/practice/problem-page/code-editor/components/problem-editor-panel";
import { ProblemSidebar } from "@/features/practice/problem-page/problem/components/problem-sidebar";
import { ProblemVisualizationPanel } from "@/features/practice/problem-page/visualization/components/common/problem-visualization-panel";
import type { ProblemPageShellProps } from "@/features/practice/problem-page/problem/types";
import { PlaybackControls } from "@/features/practice/problem-page/playback-controls";
import type { PlaybackSpeed } from "@/features/practice/problem-page/types";
import { filterUserTrace } from "@/features/practice/problem-page/visualization/trace/filter-user-trace";
import { useTraceStore } from "@/features/practice/problem-page/stores/use-trace-store";
import { ProblemPageHeader } from "@/features/practice/problem-page/problem-page-header";
import { useEffect, useState } from "react";
import { Panel, Group, Separator } from "react-resizable-panels";
import type { TraceStep } from "@/lib/trace-types";

const EMPTY_TRACE: TraceStep[] = [];

export function ProblemPageShell({
  problem,
  examples,
  starterCodeMap,
  visibleTestCases,
  submissionHistory,
}: ProblemPageShellProps) {
  const activeCaseId = useTraceStore((state) => state.activeCaseId);
  const activeTrace = useTraceStore(
    (state) =>
      (activeCaseId ? state.tracesByCaseId[activeCaseId] : undefined) ??
      EMPTY_TRACE,
  );
  const trace = filterUserTrace(activeTrace);
  const currentStepIndex = useTraceStore((state) => state.currentStepIndex);
  const setCurrentStepIndex = useTraceStore(
    (state) => state.setCurrentStepIndex,
  );

  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [isAiHintsOpen, setIsAiHintsOpen] = useState(false);

  const lastStepIndex = trace.length - 1;
  const isAtEnd = trace.length === 0 || currentStepIndex >= lastStepIndex;

  const isDisabled = isAtEnd;

  const resetTraces = useTraceStore((state) => state.resetTraces);
  const resetTestResults = useTraceStore((state) => state.resetTestResults)

  // Effect 1: Cleanup global Zustand state when leaving the page
  useEffect(() => {
    return () => {
      resetTraces();
      resetTestResults();
    };
  }, [resetTraces, resetTestResults]);

  // Effect 2: Prevent playing state desync when jumping to boundaries
  useEffect(() => {
    if (isAtEnd && isPlaying) {
      setIsPlaying(false);
    }
  }, [isAtEnd, isPlaying]);

  // Effect 3: Execution playback loop
  useEffect(() => {
    if (!isPlaying || isAtEnd) return;

    const intervalId = window.setInterval(() => {
      setCurrentStepIndex((prev) => {
        const next = prev + 1;
        if (next >= lastStepIndex) {
          setIsPlaying(false);
          return lastStepIndex;
        }
        return next;
      });
    }, 1000 / speed);

    return () => window.clearInterval(intervalId);
  }, [
    isPlaying,
    isAtEnd,
    lastStepIndex,
    speed,
    setCurrentStepIndex,
  ]);
  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-background">
      <ProblemPageHeader title={problem.title} />
      <Group
        orientation="horizontal"
        defaultLayout={{
          "problem-sidebar": 25,
          "problem-editor": 50,
          "problem-visualization": 25,
        }}
      >
        <Panel
          id="problem-sidebar"
          defaultSize={25}
          minSize="15%"
          maxSize="25%"
        >
          <ProblemSidebar problem={problem} examples={examples} />
        </Panel>
        <Separator className="group relative flex w-2 items-center justify-center bg-transparent transition-colors hover:bg-zinc-800/20 active:bg-zinc-800/40 border-x border-border">
          <div className="h-8 w-1 rounded-full bg-border/60 transition-colors group-hover:bg-emerald-400 group-active:bg-emerald-500" />
        </Separator>
        <Panel id="problem-editor" defaultSize={50}>
          <ProblemEditorPanel
            isAiHintsOpen={isAiHintsOpen}
            onAiHintsOpenChange={setIsAiHintsOpen}
            problem_id={problem.id}
            problem={problem}
            function_name={problem.function_name}
            class_name={problem.class_name}
            starterCodeMap={starterCodeMap}
            visibleTestCases={visibleTestCases}
            submission_history={submissionHistory}
          />
        </Panel>
        <Separator
          disabled={isAiHintsOpen}
          className={`group relative flex w-2 items-center justify-center bg-transparent border-x border-border ${
            isAiHintsOpen
              ? "cursor-default"
              : "transition-colors hover:bg-zinc-800/20 active:bg-zinc-800/40"
          }`}
        >
          <div
            className={`h-8 w-1 rounded-full bg-border/60 ${
              isAiHintsOpen
                ? ""
                : "transition-colors group-hover:bg-emerald-400 group-active:bg-emerald-500"
            }`}
          />
        </Separator>
        <Panel
          id="problem-visualization"
          defaultSize={25}
          minSize="20%"
          maxSize="40%"
        >
          <ProblemVisualizationPanel />
        </Panel>
      </Group>
      <PlaybackControls
        currentStep={currentStepIndex + 1}
        totalSteps={trace.length}
        isPlaying={isPlaying && !isDisabled}
        isDisabled={isDisabled}
        speed={speed}
        onStepChange={(step) => setCurrentStepIndex(step - 1)}
        onPlayPauseToggle={() => setIsPlaying((playing) => !playing)}
        onSpeedChange={setSpeed}
      />
    </div>
  );
}
