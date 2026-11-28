import { type ReactNode, useEffect, useState } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { CommandButton } from "@/commands/command-button";
import { useRegisterCommands } from "@/commands/use-register-commands";
import { type ReferenceRoute, referenceOf } from "@/navigation/references";

import { RefKey } from "./ref-shape";

/** How long a copy button says what it copied. */
const COPIED_MS = 1500;

type Copy = "copy-link" | "copy-id" | "copy-reference";

const DONE: Record<Copy, string> = {
  "copy-link": "Copied link",
  "copy-id": "Copied ID",
  "copy-reference": "Copied reference",
};

interface Copies {
  link: string;
  id: string;
  reference: string | undefined;
  said: { what: Copy; failed: boolean } | undefined;
  copy: (what: Copy, text: string) => void;
}

const useRecordActions = defineActions(
  appCatalog,
  "record",
  ({ link, id, reference, said, copy }: Copies) => {
    const label = (what: Copy) =>
      said?.what !== what ? undefined : said.failed ? "Could not copy" : DONE[what];
    return {
      "copy-link": { run: () => copy("copy-link", link), label: label("copy-link") },
      "copy-id": { run: () => copy("copy-id", id), label: label("copy-id") },
      "copy-reference": {
        run: () => {
          if (reference !== undefined) copy("copy-reference", reference);
        },
        enabled: reference !== undefined,
        label: label("copy-reference"),
      },
    };
  }
);

/**
 * The record in view's key with its copy buttons (IV4): copy link, copy ID, and copy the
 * `dispatch://` reference that agents read, where the record has one. `$mod+<` and `$mod+.` copy
 * the link and the ID from anywhere on the page. Draw it once per record in view: on its page at
 * the top of the properties panel, in a peek in its header.
 */
export function RecordKey({
  id,
  href,
  reference,
}: {
  /** The key or id a reader names the record by. */
  id: string;
  /** The record page's address, from `recordHref`. */
  href: string;
  reference?: ReferenceRoute;
}): ReactNode {
  const [said, setSaid] = useState<Copies["said"]>();
  useEffect(() => {
    if (said === undefined) return;
    const timer = setTimeout(() => setSaid(undefined), COPIED_MS);
    return () => clearTimeout(timer);
  }, [said]);
  const copy = (what: Copy, text: string) => {
    navigator.clipboard.writeText(text).then(
      () => setSaid({ what, failed: false }),
      () => setSaid({ what, failed: true })
    );
  };
  useRegisterCommands(
    appCatalog,
    "record",
    useRecordActions({
      link: new URL(href, window.location.origin).href,
      id,
      reference: reference === undefined ? undefined : referenceOf(reference),
      said,
      copy,
    })
  );
  return (
    <span className="flex min-w-0 items-center gap-1" data-slot="record-key">
      <span className="min-w-0 truncate">
        <RefKey>{id}</RefKey>
      </span>
      <span className="ml-auto flex shrink-0 items-center">
        <CommandButton commandId="record.copy-link" size="icon-xs" />
        <CommandButton commandId="record.copy-id" size="icon-xs" />
        <CommandButton commandId="record.copy-reference" size="icon-xs" />
      </span>
    </span>
  );
}
