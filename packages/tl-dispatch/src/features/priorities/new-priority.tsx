import { Button } from "@legion/ui/components/button";
import { Input } from "@legion/ui/components/input";
import { type ReactNode, useState } from "react";

import { ISSUE_TITLE_MAX } from "@/data/priority-list";

/**
 * The form a new priority is written in, one line at the list's top, as upstream's: its title,
 * trimmed and at most `ISSUE_TITLE_MAX` characters, then Add priority, which waits for a title,
 * and Cancel. It opens with the focus in the title.
 */
export function NewPriorityForm({
  onAdd,
  onClose,
}: {
  onAdd: (title: string) => void;
  onClose: () => void;
}): ReactNode {
  const [title, setTitle] = useState("");
  return (
    <form
      aria-label="New priority"
      className="flex flex-wrap items-center gap-2 border-b border-border px-gutter py-2"
      onSubmit={(event) => {
        event.preventDefault();
        const named = title.trim();
        if (named === "") return;
        onAdd(named);
        onClose();
      }}
    >
      <Input
        aria-label="Title of the new priority"
        autoFocus
        className="min-w-0 flex-1 basis-64"
        maxLength={ISSUE_TITLE_MAX}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="What the new priority is"
        value={title}
      />
      <Button disabled={title.trim() === ""} type="submit">
        Add priority
      </Button>
      <Button onClick={onClose} type="button" variant="ghost">
        Cancel
      </Button>
    </form>
  );
}
