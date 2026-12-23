import { PropertiesPanel, Property, PropertyGroup } from "@legion/ui/blocks/properties-panel";
import { DayPicker, ValuePicker, ValuesPicker } from "@legion/ui/blocks/value-picker";
import { formatDay } from "@legion/ui/lib/format";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { Badge } from "@legion/ui/ui/badge";
import { Button } from "@legion/ui/ui/button";
import { type ReactNode, useEffect, useMemo, useState } from "react";

import { PersonIcon, PullRequestIcon } from "@/commands/icons";
import { type IssueDetails, isClosed } from "@/data/issue/issue";
import { pullRequestsOf } from "@/data/issue/sub-issues";
import {
  type FieldFailure,
  type IssueField,
  type IssueWrites,
  useAssignableLogins,
  useProjectLabels,
} from "@/data/issue/writes";
import {
  holderOf,
  isPriorityValue,
  issueStatuses,
  PRIORITY_VALUES,
  type PriorityValue,
  priorityName,
  statusText,
} from "@/data/issues/fields";
import type { IssuePriority } from "@/data/priority";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { HolderMark } from "@/parts/issue-row";
import { PriorityBars } from "@/parts/priority";
import { StatusGlyph } from "@/parts/status";
import { usePageToasts } from "@/parts/toasts";
import { IssueStatusNotes } from "@/upstream/widgets/issue-fields";
import type { EditedField, FieldEditing } from "./use-issue-commands";

const LINK = cn(
  textVariants(),
  "flex min-w-0 items-center gap-1.5 rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-focus"
);

/** A write of a field that failed says why in a toast, with its Retry where trying again can work. */
function useFailureToast({ failure }: { readonly failure: FieldFailure | undefined }): void {
  const raise = usePageToasts();
  const text = failure?.text;
  const retry = failure?.retry;
  useEffect(() => {
    if (text === undefined) return;
    raise({
      failure: true,
      title: text,
      ...(retry === undefined ? {} : { action: { label: "Retry", run: retry } }),
    });
    // One toast for each failure: `retry` is made anew on each render.
  }, [raise, text]);
}

/** What opens and closes a field's list, which a key does too. */
interface Opening {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

const STATUS_OPTIONS = issueStatuses.map((status) => ({
  glyph: <StatusGlyph status={status} />,
  label: statusText(status),
  value: status,
}));

function StatusProperty({
  field,
  disabled,
  opening,
}: {
  field: IssueField<string>;
  disabled: boolean;
  opening: Opening;
}) {
  return (
    <ValuePicker
      {...opening}
      disabled={disabled}
      label="Status"
      onPick={field.set}
      options={STATUS_OPTIONS}
      value={field.value}
    >
      <StatusGlyph className="size-4" status={field.value} />
      <span className="truncate">{statusText(field.value)}</span>
    </ValuePicker>
  );
}

const LEVELS: Record<PriorityValue, IssuePriority | null> = {
  none: null,
  p0: 0,
  p1: 1,
  p2: 2,
  p3: 3,
};
const priorityValueOf = (level: IssuePriority | null): PriorityValue =>
  level === null ? "none" : PRIORITY_VALUES[level];

const PRIORITY_OPTIONS = PRIORITY_VALUES.map((value) => ({
  glyph: <PriorityBars label={priorityName(value)} rank={{ priority: LEVELS[value] }} />,
  label: priorityName(value),
  value,
}));

function PriorityProperty({
  field,
  disabled,
  opening,
}: {
  field: IssueWrites["priority"];
  disabled: boolean;
  opening: Opening;
}) {
  const value = priorityValueOf(field.value);
  return (
    <ValuePicker
      {...opening}
      disabled={disabled}
      inherited={field.from !== null}
      label="Priority"
      onPick={(picked) => {
        if (isPriorityValue(picked)) field.set(LEVELS[picked]);
      }}
      options={PRIORITY_OPTIONS}
      value={value}
    >
      <PriorityBars
        className="size-4"
        label={priorityName(value)}
        rank={{ priority: field.value }}
      />
      <span className="truncate">
        {priorityName(value)}
        {field.from === null ? null : (
          <span className="text-muted-foreground"> from {field.from}</span>
        )}
      </span>
    </ValuePicker>
  );
}

const NOBODY = "";

function AssigneeProperty({
  field,
  disabled,
}: {
  field: IssueField<string | null>;
  disabled: boolean;
}) {
  const people = useAssignableLogins();
  const login = field.value;
  const options = useMemo(() => {
    const known = people.state === "ready" ? people.data : [];
    // The person who holds it stays a choice, though the list no longer names them.
    const logins = login === null || known.includes(login) ? known : [login, ...known];
    return [
      { glyph: <PersonIcon aria-hidden />, label: "No assignee", value: NOBODY },
      ...logins.map((each) => ({
        glyph: <HolderMark holder={{ kind: "assignee", name: each }} />,
        label: each,
        value: each,
      })),
    ];
  }, [people, login]);
  return (
    <ValuePicker
      disabled={disabled}
      label="Assignee"
      onPick={(picked) => field.set(picked === NOBODY ? null : picked)}
      options={options}
      value={login ?? NOBODY}
    >
      {login === null ? (
        <span className="text-muted-foreground">Add assignee</span>
      ) : (
        <>
          <HolderMark holder={{ kind: "assignee", name: login }} />
          <span className="truncate">{login}</span>
        </>
      )}
    </ValuePicker>
  );
}

function DueDateProperty({
  field,
  disabled,
}: {
  field: IssueField<string | null>;
  disabled: boolean;
}) {
  const [now] = useState(() => new Date());
  return (
    <DayPicker disabled={disabled} label="Due date" onPick={field.set} value={field.value}>
      {field.value === null ? (
        <span className="text-muted-foreground">Add due date</span>
      ) : (
        <span className="tabular-nums">{formatDay(field.value, now)}</span>
      )}
    </DayPicker>
  );
}

/** The longest label Dispatch takes. */
const LABEL_LENGTH = 40;

function LabelsProperty({
  field,
  project,
  disabled,
  opening,
}: {
  field: IssueField<readonly string[]>;
  project: string;
  disabled: boolean;
  opening: Opening;
}) {
  const options = useProjectLabels(project, opening.open);
  return (
    <ValuesPicker
      {...opening}
      className="h-auto min-h-control-sm flex-wrap gap-1 py-1"
      disabled={disabled}
      label="Labels"
      maxLength={LABEL_LENGTH}
      onSave={field.set}
      options={options}
      values={field.value}
    >
      {field.value.length === 0 ? (
        <span className="text-muted-foreground">Add labels</span>
      ) : (
        field.value.map((label) => (
          <Badge className="max-w-full" key={label} variant="outline">
            <span className="truncate">{label}</span>
          </Badge>
        ))
      )}
    </ValuesPicker>
  );
}

/** Issues by their keys, each a link. */
function IssueLinks({ keys }: { keys: readonly string[] }): ReactNode {
  return (
    <span className="flex min-w-0 flex-wrap gap-x-2">
      {keys.map((key) => (
        <PageLink
          className={cn(LINK, "tabular-nums")}
          key={key}
          page={routes.issue.issue}
          params={{ key }}
        >
          {key}
        </PageLink>
      ))}
    </span>
  );
}

/** The issue's facts, each changed where it stands. A relation with nothing in it is not drawn; a
 *  fact a reader sets shows how to add it. */
export function IssueProperties({
  editing,
  issue,
  writes,
}: {
  editing: FieldEditing;
  issue: IssueDetails;
  writes: IssueWrites;
}): ReactNode {
  const closed = isClosed(issue);
  useFailureToast(writes.priority);
  useFailureToast(writes.assignee);
  useFailureToast(writes.dueDate);
  useFailureToast(writes.release);
  const opening = (field: EditedField): Opening => ({
    onOpenChange: (open) => editing.change(field, open),
    open: editing.isOpen(field),
  });
  const holder = holderOf({ assignee: null, claim: issue.claim });
  const pulls = pullRequestsOf(issue.external_links);
  const waitsOn = issue.blocked_by ?? [];
  const holdsUp = issue.blocks ?? [];
  const related = [holder, pulls[0], waitsOn[0], holdsUp[0]].some((fact) => fact !== undefined);
  return (
    <>
      <PropertiesPanel
        groups={
          related ? (
            <PropertyGroup title="Work">
              {holder === undefined ? null : (
                <Property label="Held by">
                  <HolderMark holder={holder} />
                  <span className="truncate">{holder.name}</span>
                  <Button
                    className="ml-auto text-muted-foreground"
                    disabled={writes.release.saving}
                    onClick={writes.release.run}
                    size="sm"
                    variant="ghost"
                  >
                    Release
                  </Button>
                </Property>
              )}
              {pulls.length === 0 ? null : (
                <Property label="Pull requests" wraps>
                  {pulls.map((pull) => (
                    <a
                      className={cn(LINK, "tabular-nums")}
                      href={pull.url}
                      key={pull.url}
                      rel="noreferrer"
                      target="_blank"
                    >
                      <PullRequestIcon aria-hidden className="size-4" />
                      {pull.name}
                    </a>
                  ))}
                </Property>
              )}
              {waitsOn.length === 0 ? null : (
                <Property label="Waits on" wraps>
                  <IssueLinks keys={waitsOn} />
                </Property>
              )}
              {holdsUp.length === 0 ? null : (
                <Property label="Holds up" wraps>
                  <IssueLinks keys={holdsUp} />
                </Property>
              )}
            </PropertyGroup>
          ) : null
        }
      >
        <Property label="Status">
          <StatusProperty disabled={closed} field={writes.status} opening={opening("status")} />
        </Property>
        <Property label="Priority">
          <PriorityProperty
            disabled={closed}
            field={writes.priority}
            opening={opening("priority")}
          />
        </Property>
        <Property label="Assignee">
          <AssigneeProperty disabled={closed} field={writes.assignee} />
        </Property>
        <Property label="Due date">
          <DueDateProperty disabled={closed} field={writes.dueDate} />
        </Property>
        <Property label="Labels" wraps>
          <LabelsProperty
            disabled={closed}
            field={writes.labels}
            opening={opening("labels")}
            project={issue.project}
          />
        </Property>
      </PropertiesPanel>
      <IssueStatusNotes
        issueKey={issue.key}
        noteClassName={cn(textVariants(), "px-3 text-danger")}
        statusMove={writes.statusMove}
      />
    </>
  );
}
