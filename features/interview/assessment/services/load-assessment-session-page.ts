import type { Difficulty, Duration } from "@/features/interview/types";
import type {
  ProblemDescription,
  ProblemExample,
  AssessmentSessionProps,
} from "@/features/interview/assessment/types";
import { isSupportedLanguage } from "@/features/code-editor/languages";
import type { StarterCodeMap } from "@/features/practice/problem-page/problem/types";
import { createClient } from "@/lib/supabase/server";

const VALID_DURATIONS: Duration[] = [15, 30, 45, 60];
const VALID_PROBLEM_COUNTS = [1, 2, 3];
const VALID_DIFFICULTIES: Difficulty[] = ["Easy", "Medium", "Hard"];

interface AssessmentSessionConfig {
  duration: Duration;
  problemCount: number;
  difficulties: Difficulty[];
  language: AssessmentSessionProps["language"];
}

interface SessionConfigValues {
  duration: unknown;
  problem_count: unknown;
  difficulties: unknown;
  language: unknown;
}

function isDifficulty(value: unknown): value is Difficulty {
  return VALID_DIFFICULTIES.some((difficulty) => difficulty === value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseDifficulties(value: unknown): Difficulty[] | null {
  let parsedValue = value;

  if (typeof parsedValue === "string") {
    try {
      parsedValue = JSON.parse(parsedValue);
    } catch {
      return null;
    }
  }

  if (parsedValue === null) {
    return [];
  }

  if (Array.isArray(parsedValue) && parsedValue.every(isDifficulty)) {
    return parsedValue;
  }

  return null;
}

function parseAssessmentSessionConfig(
  values: SessionConfigValues,
): AssessmentSessionConfig {
  const storedDuration =
    typeof values.duration === "string"
      ? Number(values.duration)
      : values.duration;
  const storedProblemCount =
    typeof values.problem_count === "string"
      ? Number(values.problem_count)
      : values.problem_count;
  const duration = VALID_DURATIONS.find((value) => value === storedDuration);
  const problemCount = VALID_PROBLEM_COUNTS.find(
    (value) => value === storedProblemCount,
  );
  const difficulties = parseDifficulties(values.difficulties);
  const language = isSupportedLanguage(values.language)
    ? values.language
    : null;

  if (!duration || !problemCount || difficulties === null || !language) {
    const invalidFields = [
      !duration ? `duration=${JSON.stringify(values.duration)}` : null,
      !problemCount
        ? `problem_count=${JSON.stringify(values.problem_count)}`
        : null,
      difficulties === null
        ? `difficulties=${JSON.stringify(values.difficulties)}`
        : null,
      !language ? `language=${JSON.stringify(values.language)}` : null,
    ].filter((field): field is string => field !== null);
    const details = `Invalid assessment session configuration: ${invalidFields.join(", ")}`;

    console.error(details);
    throw new Error(details);
  }

  return { duration, problemCount, difficulties, language };
}

function parseProblemRow(
  value: unknown,
): Omit<ProblemDescription, "examples"> {
  if (!isRecord(value)) {
    throw new Error("An assessment problem had an invalid format.");
  }

  const difficulty =
    typeof value.difficulty === "string"
      ? VALID_DIFFICULTIES.find((candidate) => candidate === value.difficulty)
      : undefined;

  if (
    typeof value.id !== "string" ||
    typeof value.title !== "string" ||
    typeof value.description !== "string" ||
    !difficulty ||
    !Array.isArray(value.constraints) ||
    !value.constraints.every((constraint) => typeof constraint === "string") ||
    !Array.isArray(value.function_parameters) ||
    !value.function_parameters.every(
      (parameter) => typeof parameter === "string",
    ) ||
    !isRecord(value.function_parameter_defaults)
  ) {
    throw new Error("An assessment problem had an invalid format.");
  }

  return {
    id: value.id,
    title: value.title,
    difficulty,
    description: value.description,
    constraints: value.constraints,
    functionParameters: value.function_parameters,
    functionParameterDefaults: value.function_parameter_defaults,
    defaultParameterExpectedOutput: value.default_parameter_expected_output,
  } satisfies Omit<ProblemDescription, "examples">;
}

async function loadAssessmentProblems(
  supabase: Awaited<ReturnType<typeof createClient>>,
  sessionId: string,
  problemCount: number,
  language: AssessmentSessionProps["language"],
): Promise<{
  problems: ProblemDescription[];
  starterCodeMaps: Record<string, StarterCodeMap>;
}> {
  const { data: sessionProblemRows, error: sessionProblemsError } =
    await supabase
      .from("session_problems")
      .select("problem_id, problem_index")
      .eq("session_id", sessionId)
      .order("problem_index", { ascending: true });

  if (sessionProblemsError) {
    throw new Error("Failed to load persisted assessment problems.", {
      cause: sessionProblemsError,
    });
  }

  if (!sessionProblemRows?.length) {
    throw new Error("Assessment session has no persisted problems.");
  }

  if (sessionProblemRows.length !== problemCount) {
    throw new Error(
      "Assessment session problem count does not match its saved configuration.",
    );
  }

  const problemIds = sessionProblemRows.map((row) => row.problem_id);
  const { data: problemRows, error: problemError } = await supabase
    .from("problems")
    .select(
      "id, title, description, difficulty, constraints, function_parameters, function_parameter_defaults, default_parameter_expected_output",
    )
    .in("id", problemIds);

  if (problemError) {
    throw new Error("Failed to load persisted assessment problem details.", {
      cause: problemError,
    });
  }

  const problemsById = new Map(
    (problemRows ?? []).map((row) => {
      const problem = parseProblemRow(row);
      return [problem.id, problem] as const;
    }),
  );

  const orderedProblems = sessionProblemRows.map((sessionProblem) => {
    const problem = problemsById.get(sessionProblem.problem_id);
    if (!problem) {
      throw new Error(
        `Persisted assessment problem ${sessionProblem.problem_id} could not be found.`,
      );
    }
    return problem;
  });

  const orderedProblemIds = orderedProblems.map(({ id }) => id);
  const [
    { data: exampleRows, error: examplesError },
    { data: starterCodeRows, error: starterCodeError },
  ] = await Promise.all([
    supabase
      .from("problem_examples")
      .select("problem_id, example_number, input, output, explanation")
      .in("problem_id", orderedProblemIds)
      .order("example_number", { ascending: true }),
    supabase
      .from("problem_starter_code")
      .select("problem_id, starter_code")
      .in("problem_id", orderedProblemIds)
      .eq("language", language),
  ]);

  if (examplesError) {
    throw new Error("Failed to load assessment problem examples.", {
      cause: examplesError,
    });
  }

  if (starterCodeError) {
    throw new Error("Failed to load assessment starter code.", {
      cause: starterCodeError,
    });
  }

  const examplesByProblemId = (exampleRows ?? []).reduce<
    Map<string, ProblemExample[]>
  >((examplesById, example) => {
    const problemExamples = examplesById.get(example.problem_id) ?? [];
    problemExamples.push({
      example_number: example.example_number,
      input: example.input,
      output: example.output,
      explanation: example.explanation,
    });
    examplesById.set(example.problem_id, problemExamples);
    return examplesById;
  }, new Map());

  const problems: ProblemDescription[] = orderedProblems.map((problem) => ({
    ...problem,
    examples: examplesByProblemId.get(problem.id) ?? [],
  }));
  const starterCodeMaps: Record<string, StarterCodeMap> = {};

  for (const row of starterCodeRows ?? []) {
    starterCodeMaps[row.problem_id] = {
      [language]: row.starter_code.replace(/\\n/g, "\n"),
    };
  }

  return { problems, starterCodeMaps };
}

export async function loadAssessmentSessionPage(
  sessionId: string,
): Promise<AssessmentSessionProps | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    throw new Error("Failed to verify assessment session access.", {
      cause: userError,
    });
  }

  if (!user) {
    return null;
  }

  const { data: session, error: sessionError } = await supabase
    .from("sessions")
    .select(
      "id, status, duration, difficulties, problem_count, started_at, language",
    )
    .eq("id", sessionId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (sessionError?.code === "22P02") {
    return null;
  }

  if (sessionError) {
    throw new Error("Failed to load assessment session.", {
      cause: sessionError,
    });
  }

  if (!session) {
    return null;
  }

  const sessionStartTime = Date.parse(session.started_at);
  const sessionDurationMinutes = Number(session.duration);
  const sessionExpiryTime =
    sessionStartTime + sessionDurationMinutes * 60_000;

  if (
    session.status === "in_progress" &&
    Number.isFinite(sessionStartTime) &&
    Number.isFinite(sessionDurationMinutes) &&
    sessionDurationMinutes > 0 &&
    Date.now() >= sessionExpiryTime
  ) {
    const { error: timeoutError } = await supabase
      .from("sessions")
      .update({ status: "timed_out" })
      .eq("id", session.id)
      .eq("user_id", user.id)
      .eq("status", "in_progress");

    if (timeoutError) {
      throw new Error(
        "Failed to mark expired assessment session as timed out.",
        { cause: timeoutError },
      );
    }

    return null;
  }

  if (session.status !== "in_progress") {
    return null;
  }

  const config = parseAssessmentSessionConfig(session);
  const { problems, starterCodeMaps } = await loadAssessmentProblems(
    supabase,
    session.id,
    config.problemCount,
    config.language,
  );

  return {
    sessionId: session.id,
    sessionStartDate: session.started_at,
    language: config.language,
    duration: config.duration,
    difficulties: config.difficulties,
    problems,
    starterCodeMaps,
  };
}
