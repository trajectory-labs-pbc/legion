import { InlineEdit } from "@legion/ui/components/inline-edit";
import type { ReactNode } from "react";

import { type IssueWrites, TITLE_MAX_LENGTH } from "@/data/issue/writes";
import type { Opening } from "./one-open";
import { WriteFailure } from "./write-failure";

/** The issue's title, edited in place while the issue is open. */
export function IssueTitle({
  closed,
  opening,
  write,
}: {
  closed: boolean;
  opening: Opening;
  write: IssueWrites["title"];
}): ReactNode {
  if (closed) return write.title;
  return (
    <InlineEdit
      editing={opening.open}
      invalid={write.titleError !== null || write.failure !== undefined}
      label="Issue title"
      maxLength={TITLE_MAX_LENGTH}
      onChange={write.writeTitle}
      onDiscard={write.discardTitle}
      onEditingChange={opening.onOpenChange}
      onSave={write.requestTitleSubmit}
      value={write.title}
    />
  );
}

/** Why the title as it reads is not the saved one. */
export function IssueTitleNote({ write }: { write: IssueWrites["title"] }): ReactNode {
  return (
    <WriteFailure
      failure={
        write.titleError === null ? write.failure : { retry: undefined, text: write.titleError }
      }
    />
  );
}
