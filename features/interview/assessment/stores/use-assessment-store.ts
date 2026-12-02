import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type AssessmentProblemSubmission =
  | { status: "not_submitted" }
  | { status: "submitting" }
  | {
      status: "submitted";
      executionId: string;
      verdict: string;
      passed: number;
      total: number;
    }
  | { status: "error"; message: string };

export interface AssessmentState {
  sessionId: string | null;
  problemIds: string[];
  submissionsByProblemId: Record<string, AssessmentProblemSubmission>;
  initializeAssessment: (sessionId: string, problemIds: string[]) => void;
  setProblemSubmission: (
    problemId: string,
    submission: AssessmentProblemSubmission,
  ) => void;
  resetAssessment: () => void;
}

export function selectUnsubmittedProblemCount(
  state: AssessmentState,
): number {
  return state.problemIds.filter(
    (problemId) =>
      state.submissionsByProblemId[problemId]?.status !== "submitted",
  ).length;
}

export function selectHasIncorrectSubmission(state: AssessmentState): boolean {
  return state.problemIds.some((problemId) => {
    const submission = state.submissionsByProblemId[problemId];
    return (
      submission?.status === "submitted" &&
      submission.verdict.toLowerCase() !== "accepted"
    );
  });
}

const initialAssessmentState = {
  sessionId: null,
  problemIds: [],
  submissionsByProblemId: {},
};

export const useAssessmentStore = create<AssessmentState>()(
  persist(
    (set) => ({
      ...initialAssessmentState,
      initializeAssessment: (sessionId, problemIds) =>
        set((state) => {
          const submissionsByProblemId = problemIds.reduce<
            Record<string, AssessmentProblemSubmission>
          >((submissions, problemId) => {
            const existingSubmission =
              state.sessionId === sessionId
                ? state.submissionsByProblemId[problemId]
                : undefined;

            submissions[problemId] =
              existingSubmission?.status === "submitting"
                ? { status: "not_submitted" }
                : (existingSubmission ?? { status: "not_submitted" });
            return submissions;
          }, {});

          return {
            sessionId,
            problemIds,
            submissionsByProblemId,
          };
        }),
      setProblemSubmission: (problemId, submission) =>
        set((state) => ({
          submissionsByProblemId: {
            ...state.submissionsByProblemId,
            [problemId]: submission,
          },
        })),
      resetAssessment: () => set(initialAssessmentState),
    }),
    {
      name: "assessment-session-state",
      storage: createJSONStorage(() => window.sessionStorage),
      skipHydration: true,
    },
  ),
);

export async function clearAssessmentSessionData(
  sessionId: string,
): Promise<void> {
  useAssessmentStore.getState().resetAssessment();
  await useAssessmentStore.persist.clearStorage();

  if (typeof window === "undefined") {
    return;
  }

  const draftPrefix = `session:${sessionId}:problem:`;
  for (const storage of [window.sessionStorage, window.localStorage]) {
    for (let index = storage.length - 1; index >= 0; index -= 1) {
      const key = storage.key(index);
      if (key?.startsWith(draftPrefix)) {
        storage.removeItem(key);
      }
    }
  }
}
