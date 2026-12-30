import { InlineEdit } from "@legion/ui/components/inline-edit";
import type { ReactNode } from "react";

import { TITLE_MAX_LENGTH, type TitleWrite } from "@/data/issue/writes/drafts";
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
  write: TitleWrite;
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
export function IssueTitleNote({ write }: { write: TitleWrite }): ReactNode {
  return (
    <WriteFailure
      failure={
        write.titleError === null ? write.failure : { retry: undefined, text: write.titleError }
      }
    />
  );
}
