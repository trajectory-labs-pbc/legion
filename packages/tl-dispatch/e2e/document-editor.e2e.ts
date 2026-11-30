// A project document in its editor (`?mode=edit`), upstream's live editor mounted in the fork's
// frame: its body draws one Markdown text as the read view draws it, each kind of block in the same
// type and spacing. The test seeds its own project, so it runs in the local mode only.
import { randomBytes } from "node:crypto";
import { createProject, createProjectDocument } from "../../dispatch/e2e/api";
import { connectedDot, documentEditor } from "../../dispatch/e2e/editor";
import { deployed, expect, type Page, test } from "./test";

const AGENT = { as: "agent" } as const;

/** One of each block a document holds. */
const TEXT = [
  "How a release goes out.",
  "",
  "## Before you start",
  "",
  "Check that the build on `main` is green.",
  "",
  "- The build passed.",
  "  - Every check.",
  "- [ ] The channel is quiet.",
  "",
  "> Release on a Tuesday morning.",
  "",
  "1. Tag the build.",
  "2. Let the pipeline take it.",
  "",
  "### Where it goes first",
  "",
  "```ts",
  "const tag = await release.tag({ build: 4182 });",
  "```",
  "",
  "| Wave | Machines |",
  "| --- | ---: |",
  "| Canary | 12 |",
  "",
  "Last words.",
].join("\n");

/** Each kind of element, as a selector under a body's root. */
const KINDS: Readonly<Record<string, string>> = {
  "a section heading": "h2",
  "a group heading": "h3",
  "a paragraph": "p",
  "inline code": "p > code",
  "a bullet list": "ul",
  "a list item": "ul > li",
  "a nested list": "li > ul",
  "a task item": "li[data-item-type='task']",
  "a numbered list": "ol",
  "a numbered item": "ol > li",
  "a quote": "blockquote",
  "a quote's words": "blockquote > p",
  "a code block": "pre",
  "a code block's code": "pre > code",
  "a table": "table",
  "a header cell": "th",
  "a cell": "td",
};

/** The blocks whose height the look compares: short lines, so no width wraps them. A code block is
 *  left out: the read view draws its bar over the code, and the editor has none. */
const HEIGHTS: Readonly<Record<string, string>> = {
  "a bullet list": "ul",
  "a numbered list": "ol",
  "a quote": "blockquote",
  "a table": "table",
};

/** The type and the box of each kind of element under the bodies `root` selects, as the browser
 *  computes them, the height of each block `HEIGHTS` names, and the space between each two blocks
 *  of the text in a row. */
async function lookOf(page: Page, root: string) {
  return page.evaluate(
    ({ kinds, root, tall }) => {
      const PROPERTIES = [
        "font-size",
        "line-height",
        "font-weight",
        "padding-top",
        "padding-bottom",
        "padding-left",
        "padding-right",
        "border-top-width",
        "border-bottom-width",
        "border-left-width",
      ];
      const kindsLook = Object.fromEntries(
        Object.entries(kinds).map(([kind, selector]) => {
          const element = document.querySelector(`${root} ${selector}`);
          if (element === null) return [kind, null];
          const style = getComputedStyle(element);
          return [kind, Object.fromEntries(PROPERTIES.map((p) => [p, style.getPropertyValue(p)]))];
        })
      );
      // The text's blocks in reading order, and the space above each but the first.
      const blocks = [...document.querySelectorAll(`${root} > *`)].filter(
        (block) => block.getBoundingClientRect().height > 0
      );
      const gaps = blocks.slice(1).map((block, at) => {
        const above = blocks[at]?.getBoundingClientRect().bottom ?? 0;
        return `${block.tagName.toLowerCase()}: ${Math.round(block.getBoundingClientRect().top - above)}`;
      });
      const heights = Object.fromEntries(
        Object.entries(tall).map(([kind, selector]) => [
          kind,
          Math.round(
            document.querySelector(`${root} ${selector}`)?.getBoundingClientRect().height ?? -1
          ),
        ])
      );
      return { kinds: kindsLook, gaps, heights };
    },
    { kinds: KINDS, root, tall: HEIGHTS }
  );
}

test.describe("a document's editor", () => {
  test.skip(deployed, "the test seeds a project of its own, so it runs in the local mode only");

  test("draws each kind of block in the read view's type, with the read view's space between blocks", async ({
    page,
  }) => {
    const key = `E${randomBytes(4).toString("hex").slice(0, 7).toUpperCase()}`;
    await createProject({ default_assignee: "alice", key, name: "Editor" }, AGENT);
    const made = await createProjectDocument(key, { content: TEXT, name: "Release guide" });
    const path = `/projects/${key}/documents/${made.artifact.slug}`;
    await page.setViewportSize({ height: 900, width: 1280 });

    await page.goto(path);
    const read = page.getByTestId("document-read-view");
    await expect(read.locator("article table")).toBeAttached();
    const readLook = await lookOf(
      page,
      "[data-testid=document-read-view] article .dispatch-markdown"
    );

    await page.goto(`${path}?mode=edit`);
    await expect(documentEditor(page)).toContainText("Last words.");
    await expect(connectedDot(page)).toHaveText("connected");
    // The editor's root holds the reading body's Markdown classes.
    await expect(
      page.locator(".dispatch-doc .legion-markdown[data-size='reading'] .ProseMirror")
    ).toHaveCount(1);
    const editLook = await lookOf(page, ".dispatch-doc .ProseMirror");

    expect(editLook.kinds).toEqual(readLook.kinds);
    expect(editLook.gaps).toEqual(readLook.gaps);
    expect(editLook.heights).toEqual(readLook.heights);
  });
});
