// A project document in its editor (`?mode=edit`), upstream's live editor mounted in the fork's
// frame: its body draws one Markdown text as the read view draws it, each kind of block in the same
// type and spacing, and a quote typed in it keeps the words typed after it. The tests seed their
// own projects, so they run in the local mode only.
import { randomBytes } from "node:crypto";
import {
  createIssue,
  createProject,
  createProjectDocument,
  getArtifactText,
} from "../../dispatch/e2e/api";
import { connectedDot, documentEditor, openSpec, typeAtEnd } from "../../dispatch/e2e/editor";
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
      // The text's blocks in reading order, and the space above each but the first, each named
      // by its kind: the editor holds a code block in a box of its own where the read view has
      // the `pre` alone.
      const blocks = [...document.querySelectorAll(`${root} > *`)].filter(
        (block) => block.getBoundingClientRect().height > 0
      );
      const kindOf = (block: Element) =>
        block.matches("pre, .proof-code-block") ? "code block" : block.tagName.toLowerCase();
      const gaps = blocks.slice(1).map((block, at) => {
        const above = blocks[at]?.getBoundingClientRect().bottom ?? 0;
        return `${kindOf(block)}: ${Math.round(block.getBoundingClientRect().top - above)}`;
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

/** A new project's key, so each test seeds a project of its own. */
function projectKey(): string {
  return `E${randomBytes(4).toString("hex").slice(0, 7).toUpperCase()}`;
}

/** What stands before the words of the editor's quote: the empty quote's placeholder, or none. */
function quotePlaceholder(page: Page): Promise<string> {
  return documentEditor(page)
    .locator("blockquote > p")
    .evaluate((words) => getComputedStyle(words, "::before").content);
}

/** Starts a quote under the editor's last block with `> `, the input the editor turns into a
 *  quote, and waits for the empty quote to reach the server, as a person pauses before the words;
 *  the empty quote reads its placeholder. Then it types the words in two runs, the second after
 *  the first reaches the server, so a save or a redraw between them has had its turn. */
async function typeQuote(page: Page, artifact: string): Promise<void> {
  const before = (await getArtifactText(artifact)).token;
  await typeAtEnd(page, "> ");
  await expect.poll(async () => (await getArtifactText(artifact)).token).not.toBe(before);
  expect(await quotePlaceholder(page)).toBe('"Quote"');
  await page.keyboard.type("quoted words");
  expect(await quotePlaceholder(page)).toBe("none");
  await page.keyboard.type(" and more words");
  await expect
    .poll(async () => (await getArtifactText(artifact)).markdown)
    .toContain("> quoted words and more words");
  await page.keyboard.type(" and the rest.");
}

/** Every word typed into the quote is in the editor's one quote, the caret stands at the quote's
 *  end, and the server holds the quote. */
async function expectOneQuote(page: Page, artifact: string): Promise<void> {
  const quoted = "quoted words and more words and the rest.";
  const quotes = documentEditor(page).locator("blockquote");
  await expect(quotes).toHaveCount(1);
  await expect(quotes).toHaveText(quoted);
  const beforeCaret = await quotes.evaluate((quote) => {
    const selection = window.getSelection();
    const node = selection?.anchorNode;
    if (selection === null || node === null || node === undefined || !quote.contains(node)) {
      return null;
    }
    const range = document.createRange();
    range.setStart(quote, 0);
    range.setEnd(node, selection.anchorOffset);
    return range.toString();
  });
  expect(beforeCaret).toBe(quoted);
  await expect
    .poll(async () => (await getArtifactText(artifact)).markdown)
    .toContain(`> ${quoted}`);
}

test.describe("a document's editor", () => {
  test.skip(deployed, "the tests seed projects of their own, so they run in the local mode only");

  test("keeps the words typed after a quote's `> ` in the quote, with the caret in it", async ({
    page,
  }) => {
    const key = projectKey();
    await createProject({ default_assignee: "alice", key, name: "Quotes" }, AGENT);
    const made = await createProjectDocument(key, { content: "First words.", name: "Notes" });
    await page.setViewportSize({ height: 900, width: 1280 });
    await page.goto(`/projects/${key}/documents/${made.artifact.slug}?mode=edit`);
    await expect(documentEditor(page)).toContainText("First words.");
    await expect(connectedDot(page)).toHaveText("connected");

    await typeQuote(page, made.artifact.id);

    await expectOneQuote(page, made.artifact.id);
  });

  test("keeps the words typed after a quote's `> ` in an issue's spec, with the caret in it", async ({
    page,
  }) => {
    const key = projectKey();
    await createProject({ default_assignee: "alice", key, name: "Quotes" }, AGENT);
    const issue = await createIssue({ project: key, spec: "First words.", title: "A quote" });
    await page.setViewportSize({ height: 900, width: 1280 });
    await openSpec(page, issue.key, "First words.");

    await typeQuote(page, issue.primary_artifact_id);

    await expectOneQuote(page, issue.primary_artifact_id);
  });

  test("draws each kind of block in the read view's type, with the read view's space between blocks, and so does an issue's spec", async ({
    page,
  }) => {
    const key = projectKey();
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

    // An issue's spec, in upstream's issue page, is edited in the same type.
    const issue = await createIssue({ project: key, spec: TEXT, title: "Release guide" });
    await openSpec(page, issue.key, "Last words.");
    await expect(
      page.locator(".dispatch-doc .legion-markdown[data-size='reading'] .ProseMirror")
    ).toHaveCount(1);
    const specLook = await lookOf(page, ".dispatch-doc .ProseMirror");
    expect(specLook.kinds).toEqual(readLook.kinds);
    expect(specLook.gaps).toEqual(readLook.gaps);
    expect(specLook.heights).toEqual(readLook.heights);
  });
});
