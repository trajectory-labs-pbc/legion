import { type Read, useRead } from "@/data/read";
import type { CheckBlock, CheckResult } from "@/upstream/contract";
import {
  type CheckStateReads,
  checkStanding,
  type PlannedStep,
  type StepTaskRows,
  stepTasks,
  useStepsCatchUp,
} from "@/upstream/logic/issue";
import { issueResultsQuery, issueStepsQuery } from "@/upstream/queries";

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
    /** The server's own word for a state this build does not know. */
    readonly word: string | undefined;
  }[];
}

/** A step's state, with the server's own word for one this build does not know. */
function stepStanding(step: PlannedStep): { state: StepState; word: string | undefined } {
  switch (step.state) {
    case "running":
    case "passed":
      return { state: step.state, word: undefined };
    case "failed":
    case "stopped":
      return { state: "failed", word: undefined };
    case "not started":
      return { state: "waiting", word: undefined };
    case "other":
      return { state: "waiting", word: step.result };
  }
}

/** A task runs while any step does, so a step sent back and running again is no failure. */
function taskState(states: readonly StepState[]): StepState {
  if (states.includes("running")) return "running";
  if (states.includes("failed")) return "failed";
  return states.length > 0 && states.every((state) => state === "passed") ? "passed" : "waiting";
}

function plannedTask({ task, needs, planned }: StepTaskRows): PlannedTask {
  const steps = planned.map((step) => ({
    name: step.name,
    place: step.step,
    ...stepStanding(step),
  }));
  return {
    name: task,
    needs: needs ?? [],
    state: taskState(steps.map((step) => step.state)),
    steps,
  };
}

/** The issue's tasks in its plan's order, each with its steps. */
export const useIssueTasks = (key: string): Read<readonly PlannedTask[]> =>
  useRead(issueStepsQuery(key), { select: (steps) => stepTasks(steps).map(plannedTask) });

/** Every run of the issue's tasks, for upstream's history of them. While it is `shown`, it reads
 *  again at upstream's times, since a run's record can land after the event that names it. */
export function useTaskRuns(key: string, shown: boolean): Read<readonly StepTaskRows[]> {
  useStepsCatchUp(key, shown, "catch-up");
  return useRead(issueStepsQuery(key), { select: stepTasks });
}

/** A check of the issue's verification document, and whether its pass stands. */
export interface Check {
  readonly id: string;
  readonly text: string;
  readonly state: StepState;
  /** Why its results do not count now. */
  readonly note: string | undefined;
}

const ORDER: readonly StepState[] = ["failed", "running", "waiting", "passed"];

/** Why a result that no longer speaks for the work as it stands does not count. */
function outOfDate(result: CheckResult | undefined): string {
  const found = result?.verdict === "pass" ? "Passed" : "Failed";
  if (result?.check_words_moved === true) return `${found} before the check changed`;
  if (result?.commit_stands?.answer === "other_commit") return `${found} on another commit`;
  return "Out of date";
}

/** Where a check stands, by upstream's one reading of its results. */
function standingOf(check: CheckStateReads): Pick<Check, "note" | "state"> {
  const { state, stands } = checkStanding(check);
  switch (state) {
    case "passed":
    case "failed":
      return { note: undefined, state };
    case "no-result":
      return { note: undefined, state: "waiting" };
    case "older":
      return { note: outOfDate(stands), state: "waiting" };
    case "retracted":
      return { note: "Result retracted", state: "waiting" };
    case "unmarked":
      return { note: "Dispatch cannot tell whether it passes", state: "waiting" };
    case "unreadable":
      return { note: "Could not read whether it passes", state: "waiting" };
  }
}

export const checkOf = (check: CheckStateReads & Pick<CheckBlock, "block_id" | "text">): Check => ({
  id: check.block_id,
  text: check.text,
  ...standingOf(check),
});

/** The issue's checks, those that failed first. */
export const useIssueChecks = (key: string): Read<readonly Check[]> =>
  useRead(issueResultsQuery(key), {
    select: ({ checks }) =>
      (checks ?? []).map(checkOf).sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state)),
  });
