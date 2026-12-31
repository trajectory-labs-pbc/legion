import { describe, expect, test } from "bun:test";
import { join } from "node:path";

import {
  type KeyRegistration,
  keyRegistrations,
  upstreamKeyRegistrations,
} from "../../tests/key-registrations";
import { UPSTREAM_WEB } from "../../tests/source";
import { APP_CONTEXTS, appCatalog } from "./app-catalog";
import { clashes, keyChecker, refuses } from "./keys";
import type { CommandContext } from "./schema";
import { UPSTREAM_LABELS } from "./upstream-labels";

const upstream = upstreamKeyRegistrations();

const UPSTREAM_INBOX = "../dispatch/web/src/features/inbox/Inbox.tsx";

/** The files of upstream's two issue pages that bind a key the fork's issue page binds. */
const UPSTREAM_ISSUE: ReadonlySet<string> = new Set([
  "../dispatch/web/src/features/issue/IssuePage.tsx",
  "../dispatch/web/src/features/issue-page/details-more.tsx",
  "../dispatch/web/src/features/issue-page/slots/details.tsx",
  "../dispatch/web/src/features/issue-page/useHeaderKeys.ts",
  "../dispatch/web/src/features/issue-page/useIssueKeymap.ts",
  "../dispatch/web/src/features/issue-page/useTreeKeymap.ts",
]);

/**
 * Each page the fork draws in place of upstream's while its flag is on, never beside it, so its
 * keys never meet the contexts only the fork's page registers.
 */
const REPLACED: readonly { contexts: readonly string[]; theirs: (file: string) => boolean }[] = [
  {
    contexts: ["inbox", "inbox-row", "inbox-bar", "split-view"],
    theirs: (file) => file === UPSTREAM_INBOX,
  },
  {
    contexts: ["issue"],
    theirs: (file) => UPSTREAM_ISSUE.has(file),
  },
];

const neverMeet = (context: string, file: string) =>
  REPLACED.some(({ contexts, theirs }) => contexts.includes(context) && theirs(file));

/**
 * Each catalog key that clashes with a key an upstream page binds: one starts the other, which
 * the engine refuses in any scope, or both are one key in one scope, where the first registered
 * wins. Upstream's dialogs are left out of the second: global commands stop under them.
 */
function clashesWithUpstream(
  contexts: readonly CommandContext[],
  registrations: readonly KeyRegistration[] = upstream
): string[] {
  const found: string[] = [];
  for (const context of contexts) {
    for (const command of context.commands) {
      for (const keys of command.keys ?? []) {
        const checker = keyChecker([keys]);
        for (const theirs of registrations) {
          const sameScope =
            theirs.scope === context.scope &&
            theirs.scope !== "dialog" &&
            !neverMeet(context.name, theirs.file);
          if (refuses(checker, theirs.keys) || (sameScope && clashes(checker, theirs.keys))) {
            found.push(
              `${context.name}.${command.name} (${keys}) and ${theirs.file}:${theirs.line} (${theirs.keys})`
            );
          }
        }
      }
    }
  }
  return found;
}

describe("upstream's key registrations", () => {
  test("are found, keys and scopes, so a sync that moves them does not empty this check", () => {
    expect(upstream.length).toBeGreaterThan(100);
    const singleO = upstream.filter((registration) => registration.keys === "o");
    expect(singleO.map((registration) => registration.file)).toEqual(
      expect.arrayContaining([
        "../dispatch/web/src/features/issue-page/useTreeKeymap.ts",
        "../dispatch/web/src/features/architecture/ArchitecturePage.tsx",
      ])
    );
    const tree = singleO.find((registration) => registration.file.endsWith("useTreeKeymap.ts"));
    expect(tree?.scope).toBe("issue");
  });

  test("take the scopes of each call handed their table by name, and each side of a chosen scope", () => {
    const written = `
      const keys = [{ id: "x", keys: "x", label: "X", run }];
      keys.push({ id: "y", keys: "y", label: "Y", run });
      useKeymap("issue", listKeys(keys));
      useKeymap(DIALOG_SCOPE, keys.map(wrap));
      useKeymap(page ? "document" : "inbox", [{ id: "z", keys: "z", label: "Z", run }]);
      const rows = [{ enabled: true, id: "w", keys: ["Tab"], label: "W" }];`;
    const scopes = (id: string) =>
      keyRegistrations("page.tsx", written)
        .filter((binding) => binding.id === id)
        .map((binding) => binding.scope);
    expect(scopes("x")).toEqual(["issue", "dialog"]);
    expect(scopes("y")).toEqual(["issue", "dialog"]);
    expect(scopes("z")).toEqual(["document", "inbox"]);
    // A row of upstream's `?` describes a key no keymap binds.
    expect(scopes("w")).toEqual([]);
  });

  test("clash with no key of the catalog", () => {
    expect(clashesWithUpstream(APP_CONTEXTS)).toEqual([]);
  });

  test("an O chord in the catalog clashes with the pages that bind O alone", () => {
    const withOChord: CommandContext[] = [
      {
        name: "global",
        parent: null,
        scope: "global",
        commands: [{ name: "pick", label: "Pick", effect: "moves nothing", keys: ["o p"] }],
      },
    ];
    const files = clashesWithUpstream(withOChord).map(
      (clash) => clash.split(" and ")[1]?.split(":")[0]
    );
    expect(files).toEqual(
      expect.arrayContaining([
        "../dispatch/web/src/features/issue-page/useTreeKeymap.ts",
        "../dispatch/web/src/features/architecture/ArchitecturePage.tsx",
      ])
    );
  });

  test("a key equal to one an upstream page binds in the same scope clashes; in another scope it does not", () => {
    const theirs: KeyRegistration[] = [
      { file: "page.tsx", line: 1, scope: "issue", id: "x", label: "X", keys: "x" },
    ];
    const ours = (scope: CommandContext["scope"]): CommandContext[] => [
      {
        name: "page",
        parent: "global",
        scope,
        commands: [{ name: "act", label: "Act", effect: "moves nothing", keys: ["X"] }],
      },
    ];
    expect(clashesWithUpstream(ours("issue"), theirs)).toEqual(["page.act (X) and page.tsx:1 (x)"]);
    expect(clashesWithUpstream(ours("board"), theirs)).toEqual([]);
  });

  test("the new Inbox's keys meet none of upstream's Inbox, which it is drawn in place of, but any other file of its scope", () => {
    const inbox = (file: string): KeyRegistration[] => [
      { file, line: 1, scope: "inbox", id: "next", label: "Next", keys: "j" },
    ];
    const ours: CommandContext[] = [
      {
        name: "inbox",
        parent: "global",
        scope: "inbox",
        commands: [{ name: "next-row", label: "Next row", effect: "moves nothing", keys: ["j"] }],
      },
    ];
    const readingPane = "../dispatch/web/src/features/inbox/ReadingPane.tsx";
    expect(clashesWithUpstream(ours, inbox(UPSTREAM_INBOX))).toEqual([]);
    expect(clashesWithUpstream(ours, inbox(readingPane))).toEqual([
      `inbox.next-row (j) and ${readingPane}:1 (j)`,
    ]);
  });
});

describe("upstream's shell keys", () => {
  test("are the catalog's global keys, with only the frame's own besides", () => {
    const live = keyRegistrations(join(UPSTREAM_WEB, "app.tsx"))
      .filter((registration) => registration.scope === "global")
      .map((registration) => registration.keys);
    // The frame's own: `[` folds the sidebar beside Shift+S, and the G chords upstream has not.
    const own = ["[", "g o", "g e", "g l", "g m", "g n"];
    const catalog = appCatalog
      .commandsOf("global")
      .flatMap((command) => command.keys ?? [])
      .filter((keys) => !own.includes(keys));
    expect(catalog.filter((keys) => !live.includes(keys))).toEqual([]);
    expect(live.filter((keys) => !catalog.includes(keys))).toEqual([]);
  });

  test("are read with their flags, and a flag that is not true or false stops the scan", () => {
    const written = (flag: string) =>
      `useKeymap("global", [{ id: "x", keys: "x", label: "X", run, inEditable: ${flag} }]);`;
    expect(keyRegistrations("app.tsx", written("true"))[0]?.inEditable).toBe(true);
    expect(() => keyRegistrations("app.tsx", written("typing"))).toThrow(
      "sets a flag to typing, which no scan reads"
    );
  });
});

/**
 * Upstream's files with bindings the scanner reads no scope for, built where no registering call
 * of their file takes them, with the scopes of the calls that register them.
 */
const TABLE_SCOPES: Readonly<Record<string, readonly string[]>> = {
  "features/issue-page/useTreeKeymap.ts": ["issue"],
  "features/inbox/ask-card-keys.ts": ["ask"],
  // The card's lead keys, which it hands to the card's own registration.
  "features/inbox/Inbox.tsx": ["ask"],
  // Define on an ask's words: the pages whose selection bar or list registers it.
  "features/threads/quote-reply.ts": ["inbox", "issue", "document"],
  "features/doc/document-define.tsx": ["document", "inbox"],
};

const upstreamFile = (file: string) => file.replace(/^\.\.\/dispatch\/web\/src\//, "");
const scopesOf = (binding: KeyRegistration): readonly string[] =>
  binding.scope === undefined ? (TABLE_SCOPES[upstreamFile(binding.file)] ?? []) : [binding.scope];

describe("our labels for upstream's bindings", () => {
  test("every upstream binding has a scope: written, declared with a literal, or listed here", () => {
    const unscoped = upstream.filter((binding) => scopesOf(binding).length === 0);
    expect(unscoped.map((binding) => `${upstreamFile(binding.file)}:${binding.line}`)).toEqual([]);
  });

  test("each names a binding upstream registers in its scope, whose label is still the one we shorten", () => {
    const drift = Object.entries(UPSTREAM_LABELS).flatMap(([key, entry]) => {
      const [scope, id] = key.split(":");
      const labels = [
        ...new Set(
          upstream
            .filter(
              (binding) =>
                binding.id === id && scope !== undefined && scopesOf(binding).includes(scope)
            )
            .map((binding) => binding.label)
        ),
      ];
      return labels.length === 1 && labels[0] === entry?.upstream
        ? []
        : [`${key}: ours shortens "${entry?.upstream}", upstream has ${JSON.stringify(labels)}`];
    });
    expect(drift).toEqual([]);
  });

  test("give every row the sheet can name by scope and id a label of four words at most", () => {
    // One id with two labels on two pages, or a label that is a condition: no one label fits.
    const unkeyed = new Set(["issue:tree-edit", "issue:tree-link", "inbox:dismiss"]);
    const ours = new Map(Object.entries(UPSTREAM_LABELS));
    const shown = [
      ...APP_CONTEXTS.flatMap((context) => context.commands.map((command) => command.label)),
      ...upstream.flatMap((binding) =>
        scopesOf(binding).flatMap((scope) => {
          const key = `${scope}:${binding.id}`;
          if (binding.id === undefined || unkeyed.has(key)) return [];
          return [ours.get(key)?.label ?? binding.label ?? ""];
        })
      ),
    ];
    const words = (label: string) => label.split(/\s+/).filter((word) => word !== "/").length;
    expect([...new Set(shown)].filter((label) => words(label) > 4)).toEqual([]);
  });
});
