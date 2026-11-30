import { afterEach, beforeAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type ReactNode, useContext } from "react";
import * as Y from "yjs";

import { Markdown } from "@/parts/markdown";
import { ReadingEditorProvider } from "@/upstream/widgets/reading-editor";
import { renderApp } from "../../../tests/app";
import { type BoxProperty, computedBox } from "../../../tests/computed";
import { waitFor } from "../../../tests/network";
import { PACKAGE_ROOT } from "../../../tests/source";
import {
  compiledBlockSchema,
  DocumentRuntime,
  type DocumentRuntimeValue,
  displayTree,
  warmMarkdownRenderer,
} from "../../../tests/upstream";

/** One of each block a document holds. */
const TEXT = [
  "## Section",
  "",
  "Words with `code` in them.",
  "",
  "### Group",
  "",
  "> A quoted line.",
  "",
  "- One",
  "  - Two",
  "",
  "1. First",
  "2. Second",
  "",
  "- [ ] A task",
  "- [x] A done task",
  "",
  "```ts",
  "const a = 1;",
  "```",
  "",
  "| Step | Minutes |",
  "| --- | ---: |",
  "| Build | 12 |",
  "",
  "Last words.",
].join("\n");

/** Each kind of element, as a selector from the body's root, which both bodies hold. */
const KINDS: readonly (readonly [string, string])[] = [
  ["a section heading", ":scope > h2"],
  ["a group heading", ":scope > h3"],
  ["a paragraph", ":scope > p"],
  ["inline code", ":scope > p code"],
  ["a bullet list", ":scope > ul"],
  ["a list item", ":scope > ul > li"],
  ["a list item's words", ":scope > ul > li > p"],
  ["a nested list", "li > ul"],
  ["a numbered list", ":scope > ol"],
  ["a numbered item", ":scope > ol > li"],
  ["a task item", "li[data-item-type='task']"],
  ["a quote", ":scope > blockquote"],
  ["a quote's words", "blockquote > p"],
  ["a code block", "pre"],
  ["a code block's code", "pre > code"],
  ["a table", "table"],
  ["a header cell", "th"],
  ["a cell", "td"],
  ["the last block", ":scope > :last-child"],
];

const PROPERTIES: readonly BoxProperty[] = [
  "font-size",
  "line-height",
  "font-weight",
  "margin-top",
  "margin-bottom",
  "padding-top",
  "padding-bottom",
  "padding-left",
  "padding-right",
  "border-top-width",
  "border-bottom-width",
  "border-left-width",
];

/** The editor library's stylesheet, which the page loads with the editor, after its own. */
const EDITOR_CSS = readFileSync(join(PACKAGE_ROOT, "../proof-editor/src/lib.css"), "utf8");

beforeAll(async () => {
  await warmMarkdownRenderer();
});

const mounted: { unmount(): void }[] = [];
const destroyed: (() => void)[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  for (const destroy of destroyed.splice(0)) destroy();
  document.body.replaceChildren();
});

/** The document runtime its provider gives the page inside it. */
let runtime: DocumentRuntimeValue | undefined;
function Runtime(): ReactNode {
  runtime = useContext(DocumentRuntime);
  return null;
}

/** The read view's body and the editor's, each holding `TEXT`. The editor is mounted as a
 *  document's editing page mounts it: its root in the document's article, made by upstream's
 *  editor through the runtime the page provides. */
async function bothBodies(): Promise<{ read: Element; edit: Element }> {
  mounted.push(
    renderApp(
      <>
        <Markdown markdown={TEXT} size="reading" tree={displayTree(TEXT)} />
        <ReadingEditorProvider>
          <Runtime />
        </ReadingEditorProvider>
      </>
    )
  );
  await waitFor(() => document.querySelector(".dispatch-markdown table") !== null);
  if (runtime === undefined) throw new Error("no document runtime");
  const article = document.createElement("article");
  article.className = "dispatch-doc relative";
  const root = document.createElement("div");
  article.append(root);
  document.body.append(article);
  const handle = await runtime.createEditor(root, {
    awareness: null,
    blockSchema: compiledBlockSchema,
    onAskBlockHosts: () => {},
    user: { color: "#000000", name: "reader" },
    watchPicture: () => () => {},
    ydoc: new Y.Doc(),
  });
  destroyed.push(() => handle.destroy());
  handle.setMarkdown(TEXT);
  const read = document.querySelector(".dispatch-markdown");
  const edit = root.querySelector(".ProseMirror");
  if (read === null || edit === null) throw new Error("a body did not draw");
  return { read, edit };
}

describe("the document's editor", () => {
  test("draws each kind of block in the read view's type and spacing", async () => {
    const { read, edit } = await bothBodies();
    const differences: string[] = [];
    for (const [kind, selector] of KINDS) {
      const inRead = read.querySelector(selector);
      const inEdit = edit.querySelector(selector);
      if (inRead === null || inEdit === null) {
        differences.push(`${kind}: ${inRead === null ? "the read view" : "the editor"} has none`);
        continue;
      }
      const readBox = await computedBox(inRead, PROPERTIES);
      const editBox = await computedBox(inEdit, PROPERTIES, { after: EDITOR_CSS });
      for (const property of PROPERTIES) {
        if (readBox[property] !== editBox[property]) {
          differences.push(
            `${kind} ${property}: read ${readBox[property]}, edit ${editBox[property]}`
          );
        }
      }
    }
    expect(differences).toEqual([]);
    // The read view draws a tight item that holds only words with no paragraph; the editor's
    // paragraph in each tight item adds no step.
    expect(read.querySelector(":scope > ul > li > ul > li > p")).toBeNull();
    const tightWords = [...edit.querySelectorAll("li[data-spread='false'] > p")];
    expect(tightWords.length).toBeGreaterThan(2);
    for (const words of tightWords) {
      expect(
        await computedBox(words, ["margin-top", "margin-bottom"], { after: EDITOR_CSS })
      ).toEqual({ "margin-top": 0, "margin-bottom": 0 });
    }
    // The editor's box round a code block adds no step: the block's step is its code's, as in the
    // read view.
    const wrapper = edit.querySelector(":scope > .proof-code-block");
    if (wrapper === null) throw new Error("the editor drew no code block box");
    expect(
      await computedBox(wrapper, ["margin-top", "margin-bottom"], { after: EDITOR_CSS })
    ).toEqual({ "margin-top": 0, "margin-bottom": 0 });
  });
});
