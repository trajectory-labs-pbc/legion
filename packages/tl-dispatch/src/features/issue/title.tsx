import { InlineEdit } from "@legion/ui/components/inline-edit";
import type { ReactNode } from "react";

import type { IssueWrites } from "@/data/issue/writes";
import { WriteFailure } from "./write-failure";

/** The issue's title, edited in place while the issue is open. */
export function IssueTitle({
  closed,
  editing,
  onEditingChange,
  write,
}: {
  closed: boolean;
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
  write: IssueWrites["title"];
}): ReactNode {
  if (closed) return write.title;
  return (
    <InlineEdit
      editing={editing}
      invalid={write.titleError !== null || write.failure !== undefined}
      label="Issue title"
      onChange={write.writeTitle}
      onDiscard={write.discardTitle}
      onEditingChange={onEditingChange}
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
