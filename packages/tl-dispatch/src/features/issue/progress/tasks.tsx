import { RecordSection } from "@legion/ui/blocks/record-section";
import { ProgressMeter } from "@legion/ui/components/progress-meter";
import { Text } from "@legion/ui/components/text";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import type { ReactNode } from "react";

import { type PlannedTask, useTaskRuns } from "@/data/issue/progress";
import type { Read } from "@/data/read";
import { StepHistory } from "@/upstream/widgets/step-history";
import { Fold } from "../fold";
import { SectionRead } from "../states";
import { countIn, StateMark } from "./state-mark";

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

export function TasksSection({
  issueKey,
  shown,
  tasks,
}: {
  issueKey: string;
  shown: boolean;
  tasks: Read<readonly PlannedTask[]>;
}): ReactNode {
  const plan = tasks.state === "ready" ? tasks.data : [];
  return (
    <RecordSection
      id="tasks"
      meta={
        <ProgressMeter
          active={countIn(plan, "running")}
          done={countIn(plan, "passed")}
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
                <TaskRuns issueKey={issueKey} shown={shown} />
              </Fold>
            </>
          )
        }
      </SectionRead>
    </RecordSection>
  );
}
