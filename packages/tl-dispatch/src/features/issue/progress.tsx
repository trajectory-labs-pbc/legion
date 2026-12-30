import { RecordSection } from "@legion/ui/blocks/record-section";
import { EmptyState } from "@legion/ui/blocks/states";
import { ProgressMeter } from "@legion/ui/components/progress-meter";
import { StateGlyph, type StateShape } from "@legion/ui/components/state-glyph";
import { Text } from "@legion/ui/components/text";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import type { ReactNode } from "react";

import { PipelineIcon } from "@/commands/icons";
import {
  type Artifact,
  issueDocuments,
  PROGRESS_DOCUMENTS,
  type ProgressDocument,
} from "@/data/issue/issue";
import {
  type Check,
  type PlannedTask,
  type StepState,
  useIssueChecks,
  useIssueTasks,
  useTaskRuns,
} from "@/data/issue/progress";
import { documentHref, useOpenIssuePart, useOpenVersion } from "@/navigation/issue-address";
import { AddressRedirect } from "@/navigation/page-link";
import { StepHistory } from "@/upstream/widgets/step-history";
import { IssueDocument } from "./document";
import { Fold } from "./fold";
import { SectionRead } from "./states";
import type { IssueViewProps } from "./view-props";

const STATES: Record<StepState, { shape: StateShape; label: string }> = {
  failed: { label: "Failed", shape: { kind: "cross" } },
  passed: { label: "Passed", shape: { kind: "check" } },
  running: { label: "Running", shape: { kind: "pie", level: 2 } },
  waiting: { label: "Not started", shape: { kind: "empty" } },
};

const StateMark = ({
  state,
  label = STATES[state].label,
}: {
  state: StepState;
  label?: string | undefined;
}) => <StateGlyph label={label} shape={STATES[state].shape} />;

const count = (states: readonly { state: StepState }[], state: StepState) =>
  states.filter((each) => each.state === state).length;

/** A task's steps in their order, each a glyph and its name, joined by a line. */
function Steps({ task }: { task: PlannedTask }): ReactNode {
  return (
    <ol aria-label={`Steps of ${task.name}`} className="flex flex-wrap items-center gap-y-1">
      {task.steps.map((step) => (
        <li
          className={cn(
            textVariants({
              size: "caption",
              tone: step.state === "running" ? "default" : "muted",
            }),
            "flex items-center gap-1.5 not-first:before:mr-0.5 not-first:before:ml-2 not-first:before:h-px not-first:before:w-3 not-first:before:bg-border"
          )}
          key={step.place}
        >
          <StateMark label={step.word} state={step.state} />
          {step.name}
        </li>
      ))}
    </ol>
  );
}

function Task({ task }: { task: PlannedTask }): ReactNode {
  return (
    <li className="flex gap-3 border-b border-border py-3 last:border-b-0">
      <span className="flex h-lh items-center">
        <StateMark state={task.state} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <span className={cn(textVariants({ weight: "medium" }), "wrap-anywhere")}>
            {task.name}
          </span>
          {task.state === "waiting" && task.needs.length > 0 ? (
            <Text size="caption" tone="muted">
              After {task.needs.join(", ")}
            </Text>
          ) : null}
        </div>
        <Steps task={task} />
      </div>
    </li>
  );
}

/** Every run of the tasks, drawn while its fold is open. */
function TaskRuns({ issueKey, shown }: { issueKey: string; shown: boolean }): ReactNode {
  const runs = useTaskRuns(issueKey, shown);
  return (
    <SectionRead noun="the runs" read={runs}>
      {(tasks) => <StepHistory tasks={tasks} />}
    </SectionRead>
  );
}

function CheckRow({ check }: { check: Check }): ReactNode {
  return (
    <li className="flex items-baseline gap-3 border-b border-border py-2 last:border-b-0">
      <span className="flex h-lh items-center self-start">
        <StateMark
          state={check.state}
          {...(check.state === "waiting" ? { label: "Not passed" } : {})}
        />
      </span>
      <Text className="min-w-0 flex-1 wrap-anywhere">{check.text}</Text>
      {check.state === "failed" ? (
        <Text className="shrink-0 text-danger" size="caption">
          Failed
        </Text>
      ) : null}
      {check.note === undefined ? null : (
        <Text className="shrink-0" size="caption" tone="muted">
          {check.note}
        </Text>
      )}
    </li>
  );
}

const DOCUMENT_TITLES: Record<ProgressDocument, string> = {
  plan: "Plan",
  verification: "Verification",
};

/** How the work goes: each task of the plan with its steps, then each check with those that failed
 *  first. The plan and the verification document, which say why, open under them. */
export function ProgressView({ issue, place, route, shown }: IssueViewProps): ReactNode {
  const tasks = useIssueTasks(issue.key);
  const checks = useIssueChecks(issue.key);
  const { drawn } = issueDocuments({ key: issue.key, kind: "issue" }, issue);
  const plan = tasks.state === "ready" ? tasks.data : [];
  const listed = checks.state === "ready" ? checks.data : [];
  const unchecked = checks.state === "ready" && listed.length === 0;
  const openVersion = useOpenVersion();
  const openPart = useOpenIssuePart(issue.key);
  // A document is open while the address is its own, since the comments beside it follow the address.
  const reading = (role: ProgressDocument, document: Artifact) => ({
    onOpenChange: (open: boolean) => (open ? openVersion(document, null) : openPart("steps")),
    open: shown && place.section === role,
  });
  const version = route.kind === "artifact" ? route.version : undefined;
  // The plan's tab address goes on to the plan, and the checks' to the verification with no check
  // to show.
  const asked =
    route.kind === "plan"
      ? drawn.plan
      : route.kind === "verification" && unchecked
        ? drawn.verification
        : undefined;
  const nothing =
    tasks.state === "ready" &&
    checks.state === "ready" &&
    plan.length + listed.length === 0 &&
    drawn.plan === undefined &&
    drawn.verification === undefined;
  if (nothing) {
    return (
      <EmptyState
        description="Its tasks and checks show here once it has a plan."
        icon={<PipelineIcon />}
        title="No work planned yet"
      />
    );
  }
  return (
    <>
      {asked === undefined ? null : <AddressRedirect to={documentHref(asked)} />}
      <RecordSection
        id="tasks"
        meta={
          <ProgressMeter
            active={count(plan, "running")}
            done={count(plan, "passed")}
            total={plan.length}
          />
        }
        title="Tasks"
      >
        <SectionRead noun="the tasks" read={tasks}>
          {(rows) =>
            rows.length === 0 ? (
              <Text tone="muted">The plan has no tasks yet.</Text>
            ) : (
              <>
                <ul>
                  {rows.map((task) => (
                    <Task key={task.name} task={task} />
                  ))}
                </ul>
                <Fold title="Every run">
                  <TaskRuns issueKey={issue.key} shown={shown} />
                </Fold>
              </>
            )
          }
        </SectionRead>
      </RecordSection>
      {unchecked ? null : (
        <RecordSection
          id="checks"
          meta={
            <ProgressMeter done={count(listed, "passed")} total={listed.length} word="passed" />
          }
          title="Checks"
        >
          <SectionRead noun="the checks" read={checks}>
            {(rows) => (
              <ul>
                {rows.map((check) => (
                  <CheckRow check={check} key={check.id} />
                ))}
              </ul>
            )}
          </SectionRead>
        </RecordSection>
      )}
      <RecordSection title="Documents">
        {PROGRESS_DOCUMENTS.map((role) => {
          const title = DOCUMENT_TITLES[role];
          const document = drawn[role];
          return document === undefined ? null : (
            <Fold id={role} key={role} opening={reading(role, document)} title={title}>
              <IssueDocument
                artifact={document}
                id={`${role}-document`}
                issue={issue}
                shown={shown}
                title={title}
                version={version}
              />
            </Fold>
          );
        })}
      </RecordSection>
    </>
  );
}
