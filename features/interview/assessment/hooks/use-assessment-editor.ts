import { useState, useEffect, useRef } from "react";
import type {
  UseAssessmentEditorOptions,
  UseAssessmentEditorReturn,
} from "@/features/interview/assessment/types";

export function useAssessmentEditor({
  sessionId,
  problemId,
  language,
  starterCodeMap,
}: UseAssessmentEditorOptions): UseAssessmentEditorReturn {
  const [code, setCode] = useState(starterCodeMap[language] ?? "");

  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const compositeKey = `session:${sessionId}:problem:${problemId}:${language}`;

  useEffect(() => {
    const loadCodeTimeout = window.setTimeout(() => {
      let savedCode = sessionStorage.getItem(compositeKey);

      if (savedCode === null) {
        savedCode = localStorage.getItem(compositeKey);
        if (savedCode !== null) {
          sessionStorage.setItem(compositeKey, savedCode);
          localStorage.removeItem(compositeKey);
        }
      }

      setCode(savedCode ?? starterCodeMap[language] ?? "");
    }, 0);

    return () => window.clearTimeout(loadCodeTimeout);
  }, [compositeKey, language, starterCodeMap]);

  const handleReset = () => {
    const defaultCode = starterCodeMap[language] ?? "";
    setCode(defaultCode);
    sessionStorage.setItem(compositeKey, defaultCode);
  };

  const handleEditorChange = (value: string | undefined) => {
    const currentCode = value || "";
    setCode(currentCode);

    // Clear existing timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    // Set new timeout for 400ms after last keystroke
    saveTimeoutRef.current = setTimeout(() => {
      sessionStorage.setItem(compositeKey, currentCode);
    }, 400);
  };

  useEffect(
    () => () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    },
    [],
  );

  return {
    code,
    language,
    handleReset,
    handleEditorChange,
  };
}
