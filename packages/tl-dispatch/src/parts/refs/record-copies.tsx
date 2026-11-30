import type { ReactNode } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { CommandButton } from "@/commands/command-button";
import { useRegisterCommands } from "@/commands/use-register-commands";
import { type ReferenceRoute, referenceOf } from "@/navigation/references";
import { useNotices } from "@/stores/notices";

/** What a record kind lets a reader copy: the set upstream offers for that kind. */
export interface Copies {
  /** The record page's address, from `recordHref`: a document's. */
  link?: string;
  /** The key or id a reader names the record by: an issue's key, an agent's session id. */
  id?: string;
  /** The `dispatch://` address agents read: an issue's, a document's. */
  reference?: ReferenceRoute;
  /** The record's name: an agent's session title. */
  title?: string;
}

/** The copies in the bar's order. */
const COPIES = ["copy-link", "copy-id", "copy-reference", "copy-title"] as const;
type Copy = (typeof COPIES)[number];

const DONE: Record<Copy, string> = {
  "copy-link": "Copied link",
  "copy-id": "Copied ID",
  "copy-reference": "Copied reference",
  "copy-title": "Copied title",
};

const useCopyActions = defineActions(
  appCatalog,
  "record",
  (texts: Partial<Record<Copy, string>>) => {
    const say = useNotices.getState().say;
    const action = (what: Copy) => {
      const text = texts[what];
      return {
        run: () => {
          if (text === undefined) return;
          navigator.clipboard.writeText(text).then(
            () => say(DONE[what]),
            () => say("Could not copy. Select the text and copy it.", true)
          );
        },
        enabled: text !== undefined,
      };
    };
    return {
      "copy-link": action("copy-link"),
      "copy-id": action("copy-id"),
      "copy-reference": action("copy-reference"),
      "copy-title": action("copy-title"),
    };
  }
);

/**
 * The record in view's copy buttons (IV4, RF4): the set upstream offers for its kind, in the
 * record header's bar on its page and in a peek's bar. Their keys work anywhere on the page:
 * `$mod+<` copies the link, `$mod+.` or upstream's `Shift+Y` the ID, upstream's `y` the reference.
 * A toast confirms the copy (KB5). Draw it once per record in view.
 */
export function RecordCopies({ link, id, reference, title }: Copies): ReactNode {
  const texts: Partial<Record<Copy, string>> = {
    "copy-link": link === undefined ? undefined : new URL(link, window.location.origin).href,
    "copy-id": id,
    "copy-reference": reference === undefined ? undefined : referenceOf(reference),
    "copy-title": title === undefined || title.trim() === "" ? undefined : title,
  };
  useRegisterCommands(appCatalog, "record", useCopyActions(texts));
  return (
    // The bar's own gap between its buttons, so the copies sit as evenly as the rest of its end.
    <span className="flex shrink-0 items-center gap-1" data-slot="record-copies">
      {COPIES.map((what) =>
        texts[what] === undefined ? null : (
          // Below 1280 px the finger's 44 px is a box round the 28 px button, not its size.
          <CommandButton commandId={`record.${what}`} data-hit-area key={what} size="icon-sm" />
        )
      )}
    </span>
  );
}
