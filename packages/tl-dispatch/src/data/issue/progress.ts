import { type Read, useRead } from "@/data/read";
import { type PlannedStep, type StepTaskRows, stepTasks } from "@/upstream/logic/issue";
import { issueResultsQuery, issueStepsQuery } from "@/upstream/queries";

export type { PlannedStep, StepTaskRows };

/** Where a task or one of its steps stands, as the page draws it. */
export type StepState = "waiting" | "running" | "passed" | "failed";

export interface PlannedTask {
  readonly name: string;
  readonly state: StepState;
  readonly needs: readonly string[];
  readonly steps: readonly {
    readonly name: string;
    readonly place: number;
    readonly state: StepState;
  }[];
  readonly runs: number;
}

function stepState(step: PlannedStep): StepState {
  switch (step.state) {
    case "running":
    case "passed":
      return step.state;
    case "failed":
    case "stopped":
      return "failed";
    default:
      return "waiting";
  }
}

/** A task runs while any step does, so a step sent back and running again is no failure. */
function taskState(states: readonly StepState[]): StepState {
  if (states.includes("running")) return "running";
  if (states.includes("failed")) return "failed";
  return states.length > 0 && states.every((state) => state === "passed") ? "passed" : "waiting";
}

export function plannedTask({ task, needs, planned, rows }: StepTaskRows): PlannedTask {
  const steps = planned.map((step) => ({
    name: step.name,
    place: step.step,
    state: stepState(step),
  }));
  return {
    name: task,
    needs: needs ?? [],
    runs: rows.length,
    state: taskState(steps.map((step) => step.state)),
    steps,
  };
}

/** The issue's tasks in its plan's order, each with its steps. */
export const useIssueTasks = (key: string): Read<readonly PlannedTask[]> =>
  useRead(issueStepsQuery(key), { select: (steps) => stepTasks(steps).map(plannedTask) });

/** A check of the issue's verification document, and whether its pass stands. */
export interface Check {
  readonly id: string;
  readonly text: string;
  readonly state: StepState;
  /** Why a recorded pass does not count now. */
  readonly note: string | undefined;
}

type Results = Awaited<ReturnType<NonNullable<ReturnType<typeof issueResultsQuery>["queryFn"]>>>;
type AnsweredCheck = NonNullable<Results["checks"]>[number];

const ORDER: readonly StepState[] = ["failed", "running", "waiting", "passed"];

type Result = NonNullable<AnsweredCheck["results"]>[number];

/** Why a pass that Dispatch does not count is not enough. */
function lapsedPass(result: Result): string {
  if (result.check_words_moved === true) return "Passed before the check changed";
  return result.commit_stands?.answer === "other_commit"
    ? "Passed on another commit"
    : "Passed, on a commit Dispatch cannot place";
}

/** Dispatch alone says whether a pass stands; the newest result says why none does. */
export function checkOf(check: AnsweredCheck): Check {
  const row = { id: check.block_id, note: undefined, text: check.text };
  if (check.pass_stands.answer === "yes") return { ...row, state: "passed" };
  const newest = check.results?.find((result) => result.retracted === undefined);
  if (newest?.verdict === "fail") return { ...row, state: "failed" };
  return { ...row, note: newest === undefined ? undefined : lapsedPass(newest), state: "waiting" };
}

/** The issue's checks, those that failed first. */
export const useIssueChecks = (key: string): Read<readonly Check[]> =>
  useRead(issueResultsQuery(key), {
    select: ({ checks }) =>
      (checks ?? []).map(checkOf).sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state)),
  });
