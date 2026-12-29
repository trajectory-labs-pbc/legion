import { type Read, useRead } from "@/data/read";
import { writeFailureNote } from "@/data/write-failure-note";
import type { IssueDetails, IssuePriority, UserState } from "@/upstream/contract";
import {
  ISSUE_LABEL_MAX,
  ISSUE_TITLE_MAX,
  type IssueHeaderWrites,
  MAX_ISSUE_LABELS,
  stateForIssue,
  useIssueAssignee,
  useIssueDueDate,
  useIssueHeaderWrites,
  useIssuePriority,
} from "@/upstream/logic/issue";
import { issuePriority } from "@/upstream/logic/issues";
import { projectIssuesQuery, usersQuery } from "@/upstream/queries";

/** What went wrong with a write, and its Retry where trying again can work. */
export interface FieldFailure {
  readonly text: string;
  readonly retry: (() => void) | undefined;
}

/** One field of an issue as its picker draws it. */
export interface IssueField<Value> {
  /** The value to draw: a pick shows from its press. */
  readonly value: Value;
  readonly set: (value: Value) => void;
}

/** A write whose failure the page itself reports. Upstream's pending-writes indicator speaks for
 *  the others. */
interface ReportedWrite {
  readonly failure: FieldFailure | undefined;
}

/** A move of the issue to one status, off while the status shown says it is made. */
interface StatusMove {
  readonly enabled: boolean;
  readonly run: () => void;
}

/** Every write of the issue page, each under upstream's own rules. */
export interface IssueWrites {
  readonly status: IssueField<string>;
  readonly priority: IssueField<IssuePriority | null> &
    ReportedWrite & {
      /** The issue an inherited priority comes from. */
      readonly from: string | null;
    };
  readonly assignee: IssueField<string | null> & ReportedWrite;
  /** The day it is due, `YYYY-MM-DD`. */
  readonly dueDate: IssueField<string | null> & ReportedWrite;
  readonly labels: IssueField<readonly string[]>;
  /** Gives the issue up for the session that holds it. */
  readonly release: ReportedWrite & {
    readonly saving: boolean;
    readonly run: () => void;
  };
  readonly pin: { readonly pinned: boolean; readonly toggle: () => void };
  readonly close: StatusMove;
  readonly reopen: StatusMove;
  /** The drafts of the route and the parent, for upstream's editors of them. */
  readonly drafts: {
    readonly drafts: IssueHeaderWrites["drafts"];
    readonly saving: boolean;
    readonly failures: Pick<DraftFailures, "parent" | "route">;
  };
  readonly title: Pick<
    IssueHeaderWrites["drafts"],
    "title" | "titleError" | "writeTitle" | "requestTitleSubmit" | "discardTitle"
  > &
    ReportedWrite;
  /** The question Dispatch's parent rule asks of a status, for `IssueStatusNotes`. */
  readonly statusMove: IssueHeaderWrites["statusMove"];
}

const failureOf = (
  write: { failed: boolean; retry: (() => void) | undefined },
  text: string | undefined
) => (write.failed && text !== undefined ? { retry: write.retry, text } : undefined);

/** A field the page holds a draft of: its refusal keeps the draft and is shown beside it. */
type DraftFailures = Partial<Record<"title" | "parent" | "route", FieldFailure>>;

const NOT_SAVED = {
  route: { refused: "Could not save the message route.", what: "the new message route" },
  title: { refused: "Could not save the title.", what: "the new title" },
};

/** Why the last save of a drafted field failed. One goes out at a time, so one at most did. */
function draftFailures({
  drafts,
  parentError,
  parentSaveFailed,
  titleRefusal,
  updateIssue,
}: IssueHeaderWrites): DraftFailures {
  if (!updateIssue.isError) return {};
  if (parentSaveFailed) return { parent: { retry: undefined, text: parentError } };
  const { route, title } = updateIssue.variables?.input ?? {};
  const failed = title !== undefined ? "title" : route !== undefined ? "route" : undefined;
  // Any other field is a pick, which upstream's pending-writes indicator speaks for.
  if (failed === undefined) return {};
  // Put back to what is saved, the title has nothing left to say.
  if (failed === "title" && !drafts.titleDirty) return {};
  if (failed === "title" && titleRefusal !== null) {
    return { title: { retry: undefined, text: titleRefusal } };
  }
  const { refused, what } = NOT_SAVED[failed];
  const text = writeFailureNote(updateIssue.error, {
    anew: "Retry sends what the field holds now as a new write.",
    refused: () => refused,
    what,
  });
  return { [failed]: { retry: drafts.retry, text } };
}

export function useIssueWrites(issue: IssueDetails, state: UserState | undefined): IssueWrites {
  const readerState = stateForIssue(state, issue.key);
  const header = useIssueHeaderWrites(issue, readerState);
  const priority = useIssuePriority(issue.key, issuePriority(issue));
  const assignee = useIssueAssignee(issue.key, issue.assignee);
  const dueDate = useIssueDueDate(issue.key, issue.due_date);
  const { drafts } = header;
  const failures = draftFailures(header);
  // A pick shows from its press, so a second press finds its move made and sends nothing.
  const status = header.pendingStatus ?? issue.status;
  return {
    assignee: {
      failure: failureOf(assignee, assignee.error),
      set: assignee.submit,
      value: assignee.shown,
    },
    close: { enabled: status !== "done", run: () => header.pickStatus("done") },
    drafts: { drafts, failures, saving: header.updateIssue.isPending },
    dueDate: {
      failure: failureOf(dueDate, dueDate.stopped ?? dueDate.error),
      set: dueDate.submit,
      // A Dispatch from before due dates answers none at all.
      value: dueDate.shown ?? null,
    },
    // Refused labels show in upstream's pending-writes indicator, with its Retry.
    labels: {
      set: (labels) => header.labels.mutate({ issueKey: issue.key, labels: [...labels] }),
      value: header.labels.isPending
        ? (header.labels.variables?.labels ?? issue.labels ?? [])
        : (issue.labels ?? []),
    },
    release: {
      failure: header.releaseClaim.isError
        ? {
            retry: header.releaseClaim.retry,
            text: writeFailureNote(header.releaseClaim.error, {
              anew: "Retry releases it again.",
              refused: () => "Could not release the issue.",
              what: "the release",
            }),
          }
        : undefined,
      run: () => header.releaseClaim.mutate(issue.key),
      saving: header.releaseClaim.isPending,
    },
    pin: {
      pinned: readerState.pinned,
      toggle: () =>
        header.pinGuard.guard(() =>
          header.pin.mutate({ issueKey: issue.key, pinned: !readerState.pinned })
        ),
    },
    priority: {
      failure: failureOf(priority, priority.stopped ?? "Could not save the priority."),
      from: priority.shown.from,
      set: priority.submit,
      value: priority.shown.level,
    },
    // Close, Reopen and a pick are one write. It waits behind a title still being saved, where
    // upstream's `requestStatus` would drop the press. A refused status shows in upstream's
    // pending-writes indicator, with its Retry.
    reopen: { enabled: status === "done", run: () => header.pickStatus("backlog") },
    status: {
      set: header.pickStatus,
      value: status,
    },
    statusMove: header.statusMove,
    title: {
      discardTitle: drafts.discardTitle,
      failure: failures.title,
      requestTitleSubmit: drafts.requestTitleSubmit,
      title: drafts.title,
      titleError: drafts.titleError,
      writeTitle: drafts.writeTitle,
    },
  };
}

/** The longest title Dispatch takes, in characters. */
export const TITLE_MAX_LENGTH = ISSUE_TITLE_MAX;

/** The people an issue can be assigned to, by login. */
export const useAssignableLogins = (): Read<readonly string[]> =>
  useRead(usersQuery(), { select: (users) => users.map((user) => user.login) });

/** What Dispatch takes as an issue's labels, beside its `ownRepoLabel`. */
export const LABEL_LIMITS = { maxCount: MAX_ISSUE_LABELS, maxLength: ISSUE_LABEL_MAX };

const GITHUB_ISSUE = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/issues\/\d+$/;

/** The `repo:` label Dispatch wrote on an issue it imported from GitHub, which it does not count:
 *  the one that names the repository of an issue it links to. */
export function ownRepoLabel({
  external_links,
  labels,
}: Pick<IssueDetails, "external_links" | "labels">): string | undefined {
  const own = new Set(
    (external_links ?? []).flatMap(({ url }) => {
      const repo = GITHUB_ISSUE.exec(url)?.[1];
      return repo === undefined ? [] : [`repo:${repo}`.toLowerCase()];
    })
  );
  return labels?.find((label) => own.has(label.toLowerCase()));
}

/** The labels the project's issues carry, to offer on this one, less those Dispatch would refuse
 *  on it. The project's own list of issues holds them, so it is read once the picker opens. */
export function useProjectLabels(project: string, enabled: boolean): readonly string[] {
  const read = useRead(
    { ...projectIssuesQuery(project, []), enabled },
    {
      select: (issues) =>
        [...new Set(issues.flatMap((issue) => issue.labels ?? []))]
          .filter((label) => label.length <= ISSUE_LABEL_MAX)
          .sort((a, b) => a.localeCompare(b)),
    }
  );
  return read.state === "ready" ? read.data : [];
}
