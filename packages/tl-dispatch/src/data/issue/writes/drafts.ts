// The fields the page holds a draft of. A refusal keeps the draft and is shown beside it. One save
// goes out at a time and carries one field, so at most one of them has failed.
import type { WriteToast } from "@/data/write";
import { writeFailureNote } from "@/data/write-failure-note";
import { ISSUE_TITLE_MAX, type IssueHeaderWrites } from "@/upstream/logic/issue";
import type { ReportedWrite } from "./field";

type Drafts = IssueHeaderWrites["drafts"];

/** What the last save of a draft came to. */
interface LastSave {
  readonly updateIssue: Pick<
    IssueHeaderWrites["updateIssue"],
    "error" | "isError" | "isPending" | "variables"
  >;
}

/** The longest title Dispatch takes, in characters. */
export const TITLE_MAX_LENGTH = ISSUE_TITLE_MAX;

const hasFailed = ({ updateIssue }: LastSave, field: "route" | "title"): boolean =>
  updateIssue.isError && updateIssue.variables?.input[field] !== undefined;

/** A failed save that Retry sends again, as the draft now reads. */
const notSaved = (
  { drafts, updateIssue }: LastSave & { readonly drafts: Pick<Drafts, "retry"> },
  { refused, what }: { refused: string; what: string }
): WriteToast => ({
  retry: drafts.retry,
  text: writeFailureNote(updateIssue.error, {
    anew: "Retry sends what the field holds now as a new write.",
    refused: () => refused,
    what,
  }),
});

type TitleDraft = Pick<
  Drafts,
  "discardTitle" | "requestTitleSubmit" | "title" | "titleError" | "writeTitle"
>;

export interface TitleWrite extends ReportedWrite, TitleDraft {}

interface TitleSaves extends LastSave, Pick<IssueHeaderWrites, "titleRefusal"> {
  readonly drafts: TitleDraft & Pick<Drafts, "retry" | "titleDirty">;
}

function titleFailure(saves: TitleSaves): WriteToast | undefined {
  // Put back to what is saved, the title has nothing left to say.
  if (!hasFailed(saves, "title") || !saves.drafts.titleDirty) return undefined;
  if (saves.titleRefusal !== null) return { retry: undefined, text: saves.titleRefusal };
  return notSaved(saves, { refused: "Could not save the title.", what: "the new title" });
}

export function titleWrite(saves: TitleSaves): TitleWrite {
  const { discardTitle, requestTitleSubmit, title, titleError, writeTitle } = saves.drafts;
  return {
    discardTitle,
    failure: titleFailure(saves),
    requestTitleSubmit,
    title,
    titleError,
    writeTitle,
  };
}

/** The parent and the message route, for upstream's editors of them. */
export interface RelationWrites {
  readonly drafts: Drafts;
  readonly saving: boolean;
  readonly parent: ReportedWrite;
  readonly route: ReportedWrite;
}

export function relationWrites(
  saves: LastSave & Pick<IssueHeaderWrites, "drafts" | "parentError" | "parentSaveFailed">
): RelationWrites {
  return {
    drafts: saves.drafts,
    parent: {
      failure: saves.parentSaveFailed ? { retry: undefined, text: saves.parentError } : undefined,
    },
    route: {
      failure: hasFailed(saves, "route")
        ? notSaved(saves, {
            refused: "Could not save the message route.",
            what: "the new message route",
          })
        : undefined,
    },
    saving: saves.updateIssue.isPending,
  };
}
