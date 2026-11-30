import { afterEach, beforeAll, describe, expect, spyOn, test } from "bun:test";
import { readFileSync } from "node:fs";
import { recordOutlineClass } from "@legion/ui/lib/record-frame";
import { compile } from "@tailwindcss/node";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http } from "msw";

import type { Ask } from "@/data/document-read";
import { KeymapProvider } from "@/upstream/shell";
import { renderApp } from "../../../tests/app";
import { parseCss, specificity, split } from "../../../tests/css";
import { answerReads, json, waitFor } from "../../../tests/network";
import { answerPickerReads, plannerMention } from "../../../tests/planner-agent";
import { settle } from "../../../tests/react";
import { APP_STYLESHEET, SRC_DIR } from "../../../tests/source";
import {
  answerRequests,
  displayTree,
  issueAsk,
  warmMarkdownRenderer,
} from "../../../tests/upstream";
import { setWidth } from "../../../tests/viewport";
import { signedInClient } from "../../../tests/writes";
import { DocumentReadView } from "./read-view";

/** A document as a person writes one: a lead, two sections, a link, a `###` step inside the
 *  first, a code block whose `##` line is code and no heading, and a table. */
const HANDBOOK = [
  "How the team ships a release.",
  "",
  "## Install",
  "",
  "Read the [install guide](https://example.com/install) first.",
  "",
  "### Build",
  "",
  "```sh",
  "## not a heading, inside the fence",
  "make install",
  "```",
  "",
  "## Usage",
  "",
  "| Command | What it does |",
  "| --- | --- |",
  "| `make` | Builds the release |",
].join("\n");

// The server's reading of each text is built by the page's own engine.
beforeAll(async () => {
  await warmMarkdownRenderer();
});

/** A footnote called in one section and defined in a later one. */
const FOOTNOTED = [
  "## Install",
  "",
  "Run the installer.[^1]",
  "",
  "## Notes",
  "",
  "[^1]: Only on Linux.",
].join("\n");

/** A link whose definition is in a later section. */
const DEFINED_LINK = [
  "## Install",
  "",
  "Read the [guide][install] first.",
  "",
  "## Links",
  "",
  "[install]: https://example.com/install",
].join("\n");

const mounted: { unmount(): void }[] = [];
const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  for (const cleanup of cleanups.splice(0)) cleanup();
});

/** An open ask on the handbook as the document's asks read gives it, with no Inbox thread, and
 *  its thread as the ask's own read gives it. */
const {
  thread,
  issue: _issue,
  ...askFields
} = issueAsk({
  anchor: {
    artifact_id: "art-1",
    block_id: null,
    mark_id: "mark-1",
    orphaned: false,
    quote: "make install",
    version: 1,
  },
  artifact_id: "art-1",
  id: "0b7d5a52-6f10-4c39-9d7e-3a2f1c0000a1",
  issue_key: null,
  options: [
    { description: "Keep the guide as it is.", label: "Keep" },
    { description: "Rewrite the first step.", label: "Rewrite" },
  ],
  question: "Is the install guide still right?",
});
const ASK: Ask = askFields;

/** Draws the read view of a document holding `markdown` and `asks`, once its Markdown has
 *  painted. The text comes with the tree the server reads it into, unless `stored` is false, as
 *  from a server of the build before. */
async function draw(markdown: string, asks: readonly Ask[] = [], { stored = true } = {}) {
  answerReads(["/api/v1/projects/CORE/artifacts/handbook-md"], () =>
    json({ id: "art-1", name: "Release handbook" })
  );
  answerReads(["/api/v1/artifacts/art-1/text"], () =>
    json(stored ? { markdown, markdown_tree: displayTree(markdown) } : { markdown })
  );
  answerReads(["/api/v1/artifacts/art-1/asks"], () => json(asks));
  answerReads([`/api/v1/asks/${ASK.id}`], () => json({ ask: ASK, ...thread }));
  const client = signedInClient();
  mounted.push(
    renderApp(
      <KeymapProvider>
        <DocumentReadView project="CORE" slug="handbook-md" />
      </KeymapProvider>,
      { path: "/projects/CORE/documents/handbook-md", client }
    )
  );
  await screen.findByRole("heading", { level: 1, name: "Release handbook" });
  await waitFor(() => client.isFetching() === 0);
  // The first Markdown on a page paints once its engine loads.
  await waitFor(() => document.querySelector("article p") !== null);
}

const outline = () => document.querySelector('nav[aria-label="Outline"]');

/** The value the cascade gives `element` for `property` at rest, from the app's own stylesheet
 *  built for the classes on the page: no hover, focus or visited rule, and no media query. */
async function restingValue(element: Element, properties: readonly string[]) {
  const classes = new Set<string>();
  for (const marked of document.querySelectorAll("[class]")) {
    for (const name of marked.classList) classes.add(name);
  }
  const compiler = await compile(readFileSync(APP_STYLESHEET, "utf8"), {
    base: SRC_DIR,
    onDependency: () => {},
  });
  const { declarations, statements } = parseCss(compiler.build([...classes]));
  const layers = statements
    .filter((statement) => statement.name === "layer")
    .flatMap((statement) => split(statement.prelude, ","));
  // An unlayered rule outranks every layer; a later layer outranks an earlier one.
  const layerRank = (context: readonly string[]) => {
    const layer = context.find((prelude) => prelude.startsWith("@layer "))?.slice(7);
    return layer === undefined ? layers.length : layers.indexOf(layer);
  };
  const winners = declarations.flatMap((declaration, order) => {
    if (!properties.includes(declaration.property)) return [];
    if (declaration.context.some((prelude) => /^@(media|supports|container)/.test(prelude))) {
      return [];
    }
    const selectors = split(declaration.context.at(-1) ?? "", ",").filter(
      (selector) =>
        !/:(hover|focus|focus-visible|focus-within|active|visited)\b/.test(selector) &&
        element.matches(selector)
    );
    if (selectors.length === 0) return [];
    const weight = Math.max(...selectors.map(specificity));
    return [{ value: declaration.value, rank: [layerRank(declaration.context), weight, order] }];
  });
  winners.sort((a, b) => {
    for (let at = 0; at < 3; at += 1) {
      const step = (a.rank[at] ?? 0) - (b.rank[at] ?? 0);
      if (step !== 0) return step;
    }
    return 0;
  });
  return winners.at(-1)?.value;
}

describe("DocumentReadView", () => {
  test("the document's name is the text's first block, the page's h1, with the document under it", async () => {
    await draw(HANDBOOK);
    const text = document.querySelector('[data-slot="record-view-text"]');
    const first = text?.firstElementChild;
    expect(first?.getAttribute("data-slot")).toBe("record-title");
    expect(first?.querySelector("h1")?.textContent).toBe("Release handbook");
    expect(text?.querySelector("article")?.textContent).toContain("How the team ships a release.");
  });

  test("an opening heading that repeats the document's name is not printed under the title", async () => {
    await draw(`# Release handbook\n\n${HANDBOOK}`);
    expect(screen.getAllByRole("heading", { name: "Release handbook" })).toHaveLength(1);
    expect(document.querySelector("article h1")).toBeNull();
    expect(document.querySelector("article")?.textContent).toContain("How the team ships");
  });

  test("draws the Markdown: its section headings, the code block as code, and the table", async () => {
    await draw(HANDBOOK);
    const article = document.querySelector("article");
    const headings = [...(article?.querySelectorAll("h2") ?? [])].map((h) => h.textContent);
    expect(headings).toEqual(["Install", "Usage"]);
    expect(article?.querySelector("pre code")?.textContent).toContain("make install");
    const cells = [...(article?.querySelectorAll("table th") ?? [])].map((th) => th.textContent);
    expect(cells).toEqual(["Command", "What it does"]);
  });

  test("the outline lists the ## headings in order, and neither a ### heading nor a ## line inside a code block", async () => {
    await draw(HANDBOOK);
    expect(outline()?.textContent ?? "").toContain("On this page");
    const entries = [...(outline()?.querySelectorAll("button") ?? [])].map((b) => b.textContent);
    expect(entries).toEqual(["Install", "Usage"]);
  });

  test("a click in the outline scrolls the text to that heading's section", async () => {
    await draw(HANDBOOK);
    const scrolled: Element[] = [];
    const scroll = spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (
      this: Element
    ) {
      scrolled.push(this);
    });
    cleanups.push(() => scroll.mockRestore());
    const usage = [...(outline()?.querySelectorAll("button") ?? [])].find(
      (button) => button.textContent === "Usage"
    );
    settle(() => usage?.click());
    expect(scrolled).toHaveLength(1);
    expect(scrolled[0]?.querySelector("h2")?.textContent).toBe("Usage");
  });

  test("a document with no headings keeps the outline's column, empty, so the title stays put", async () => {
    await draw("A short note with no sections.");
    expect(outline()).toBeNull();
    const aside = document.querySelector('[data-slot="record-view-body"]')?.lastElementChild;
    expect(aside?.getAttribute("aria-hidden")).toBe("true");
    expect(aside?.childElementCount).toBe(0);
    for (const name of recordOutlineClass.split(" ")) expect(aside?.classList).toContain(name);
  });

  test("an open ask is part of the text: its question, its quote set in with no line, its options as rows in one box", async () => {
    await draw(HANDBOOK, [ASK]);
    const ask = await screen.findByRole("region", { name: "Is the install guide still right?" });
    // After the section it quotes, not at the top.
    expect(ask.closest(".scroll-mt-6")?.querySelector("h2")?.textContent).toBe("Install");
    expect(ask.className.split(" ")).not.toContain("border");
    const quote = ask.querySelector("blockquote");
    expect(quote?.textContent).toBe("make install");
    expect(quote?.className.split(" ")).toEqual(
      expect.arrayContaining(["pl-4", "text-muted-foreground"])
    );
    expect(quote?.className).not.toContain("border");
    const options = within(ask).getByRole("radiogroup", { name: "Options" });
    expect(options.className.split(" ")).toEqual(expect.arrayContaining(["border", "p-1"]));
    const rows = within(options).getAllByRole("radio");
    expect(rows).toHaveLength(2);
    for (const row of rows) expect(row.closest("label")?.className).not.toContain("border");
    expect(within(ask).getByRole("combobox", { name: "Note" })).toBeTruthy();
    expect(within(ask).getByRole("button", { name: "Send answer" })).toBeTruthy();
  });

  test("Decline to answer is a button at the default size, and its dialog sends the decline with its note", async () => {
    const declined: unknown[] = [];
    answerRequests(
      http.post(`/api/v1/asks/${ASK.id}/decline`, async ({ request }) => {
        declined.push(await request.json());
        return json({ ...ASK, state: "declined" });
      })
    );
    await draw(HANDBOOK, [ASK]);
    const ask = await screen.findByRole("region", { name: "Is the install guide still right?" });
    const decline = within(ask).getByRole("button", { name: "Decline to answer" });
    expect(decline.getAttribute("data-size")).toBe("default");
    await userEvent.click(decline);
    const dialog = await screen.findByRole("dialog", { name: "Decline to answer" });
    await userEvent.type(
      within(dialog).getByRole("combobox", { name: "Note (optional)" }),
      "Out of date"
    );
    expect(within(dialog).getByText("31989 characters left")).toBeTruthy();
    await userEvent.click(within(dialog).getByRole("button", { name: "Decline to answer" }));
    await waitFor(() => declined.length === 1);
    expect(declined).toEqual([{ note: "Out of date" }]);
    await waitFor(() => screen.queryByRole("dialog") === null);
  });

  /** Opens the ask's decline dialog, with a decline route that keeps what each decline sent. */
  async function openDecline() {
    const declined: unknown[] = [];
    answerRequests(
      http.post(`/api/v1/asks/${ASK.id}/decline`, async ({ request }) => {
        declined.push(await request.json());
        return json({ ...ASK, state: "declined" });
      })
    );
    await draw(HANDBOOK, [ASK]);
    const ask = await screen.findByRole("region", { name: "Is the install guide still right?" });
    await userEvent.click(within(ask).getByRole("button", { name: "Decline to answer" }));
    const dialog = await screen.findByRole("dialog", { name: "Decline to answer" });
    const note = within(dialog).getByRole("combobox", { name: "Note (optional)" });
    return { declined, dialog, note };
  }

  test("the decline's note picks a reference as the composer's box does, and sends its Markdown", async () => {
    answerPickerReads();
    const { declined, dialog, note } = await openDecline();
    await userEvent.type(note, "Ask @Pl");
    const list = await within(dialog).findByRole("listbox", { name: "References" });
    await within(list).findByRole("option", { name: /Planner/ });
    await userEvent.keyboard("{Enter}");
    expect((note as HTMLTextAreaElement).value).toBe("Ask @Planner ");
    expect(within(dialog).queryByRole("listbox")).toBeNull();
    await userEvent.click(within(dialog).getByRole("button", { name: "Decline to answer" }));
    await waitFor(() => declined.length === 1);
    expect(declined).toEqual([{ note: expect.stringMatching(plannerMention("Ask ")) }]);
  });

  test("the ask's answer note picks a reference too, and the answer sends its Markdown", async () => {
    const sent: { text?: string }[] = [];
    answerRequests(
      http.post(`/api/v1/asks/${ASK.id}/answer`, async ({ request }) => {
        sent.push((await request.json()) as { text?: string });
        return new Promise<Response>(() => {});
      })
    );
    answerPickerReads();
    await draw(HANDBOOK, [ASK]);
    const ask = await screen.findByRole("region", { name: "Is the install guide still right?" });
    await userEvent.click(within(ask).getByRole("radio", { name: /Keep/ }));
    const note = within(ask).getByRole("combobox", { name: "Note" });
    await userEvent.type(note, "Ask @Pl");
    const list = await within(ask).findByRole("listbox", { name: "References" });
    await within(list).findByRole("option", { name: /Planner/ });
    await userEvent.keyboard("{Enter}");
    expect((note as HTMLTextAreaElement).value).toBe("Ask @Planner ");
    await userEvent.click(within(ask).getByRole("button", { name: "Send answer" }));
    await waitFor(() => sent.length === 1);
    expect(sent[0]?.text).toMatch(plannerMention("Ask "));
  });

  test("two open asks share one Send answer: a click answers the second, Ctrl+Enter the first", async () => {
    const second: Ask = {
      ...ASK,
      anchor: null,
      id: "0b7d5a52-6f10-4c39-9d7e-3a2f1c0000a2",
      question: "Who reviews the release notes?",
    };
    answerReads([`/api/v1/asks/${second.id}`], () => json({ ask: second, ...thread }));
    const sent: { url: string; text?: string; selected?: unknown }[] = [];
    answerRequests(
      http.post("/api/v1/asks/:id/answer", async ({ request }) => {
        const body = (await request.json()) as { text?: string; selected?: unknown };
        sent.push({ url: request.url, ...body });
        return new Promise<Response>(() => {});
      })
    );
    await draw(HANDBOOK, [ASK, second]);
    const first = await screen.findByRole("region", { name: ASK.question });
    const other = screen.getByRole("region", { name: second.question });
    // Each ask draws its own disc on the one mounted command.
    expect(within(first).getByRole("button", { name: "Send answer" })).toBeTruthy();
    expect(within(other).getByRole("button", { name: "Send answer" })).toBeTruthy();
    await userEvent.click(within(other).getByRole("radio", { name: /Rewrite/ }));
    await userEvent.click(within(other).getByRole("button", { name: "Send answer" }));
    await waitFor(() => sent.length === 1);
    expect(sent[0]?.url).toEndWith(`/api/v1/asks/${second.id}/answer`);
    await userEvent.click(within(first).getByRole("radio", { name: /Keep/ }));
    await userEvent.type(within(first).getByRole("combobox", { name: "Note" }), "Still right");
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    await waitFor(() => sent.length === 2);
    expect(sent[1]?.url).toEndWith(`/api/v1/asks/${ASK.id}/answer`);
    expect(sent[1]?.text).toBe("Still right");
  });

  test("Ctrl+Enter in the decline's note declines, as upstream's does", async () => {
    const { declined, note } = await openDecline();
    await userEvent.type(note, "Out of date");
    expect(document.activeElement).toBe(note);
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    await waitFor(() => declined.length === 1);
    expect(declined).toEqual([{ note: "Out of date" }]);
    await waitFor(() => screen.queryByRole("dialog") === null);
  });

  test("on a phone Edit is its 28 px pencil and the copies are 28 px, each with a 44 px target round it", async () => {
    // Below 1280 px upstream's stylesheet shows every button, so a phone draws one Edit, not two
    // with one hidden by a class.
    setWidth(390);
    await draw(HANDBOOK);
    const [pencil, ...more] = screen.getAllByRole("button", { name: "Edit document" });
    expect(more).toHaveLength(0);
    // Its words are for a screen reader alone.
    expect(pencil?.querySelector(".sr-only")?.textContent).toBe("Edit document");
    expect(pencil?.getAttribute("data-size")).toBe("icon-sm");
    expect(pencil?.hasAttribute("data-hit-area")).toBe(true);
    const copies = document.querySelectorAll('[data-slot="record-copies"] button');
    expect(copies.length).toBeGreaterThan(0);
    for (const copy of copies) expect(copy.hasAttribute("data-hit-area")).toBe(true);
  });

  test("from 768 px Edit is one button with its words", async () => {
    setWidth(1024);
    await draw(HANDBOOK);
    const [words, ...more] = screen.getAllByRole("button", { name: "Edit document" });
    expect(more).toHaveLength(0);
    expect(words?.textContent).toContain("Edit document");
  });

  test("an ask's options and its answer box are one form, 12 px apart, as in the Inbox pane", async () => {
    await draw(HANDBOOK, [ASK]);
    const form = document.querySelector('[data-slot="document-ask"] form');
    expect(form).not.toBeNull();
    if (form === null) return;
    expect(await restingValue(form, ["display"])).toBe("flex");
    expect(await restingValue(form, ["gap", "row-gap"])).toBe("calc(var(--spacing) * 3)");
  });

  test("a link in the text is underlined at rest", async () => {
    await draw(HANDBOOK);
    const link = screen.getByRole("link", { name: "install guide" });
    const decoration = await restingValue(link, ["text-decoration", "text-decoration-line"]);
    expect(decoration).toBe("underline");
  });

  test("MDV-51 a footnote whose definition is in a later section draws as a footnote, not as its label's characters", async () => {
    await draw(FOOTNOTED);
    await waitFor(() => document.querySelector('sup[data-type="footnote_reference"]') !== null);
    expect(document.querySelector("article")?.textContent).not.toContain("[^1]");
  });

  test("MDV-47 a footnote's reference is its label raised, and its definition a labelled block where the text holds it", async () => {
    await draw(FOOTNOTED);
    await waitFor(() => document.querySelector('dl[data-type="footnote_definition"]') !== null);
    expect(document.querySelector('sup[data-type="footnote_reference"]')?.textContent).toBe("1");
    const definition = document.querySelector('dl[data-type="footnote_definition"]');
    expect(definition?.querySelector("dt")?.textContent).toBe("1");
    expect(definition?.querySelector("dd")?.textContent).toContain("Only on Linux.");
  });

  test("MDV-51 a link whose definition is in a later section links to its address", async () => {
    await draw(DEFINED_LINK);
    const link = await screen.findByRole("link", { name: "guide" });
    expect(link.getAttribute("href")).toBe("https://example.com/install");
  });

  test("MDV-51 a text with no tree, from a server of the build before, is drawn whole", async () => {
    await draw(DEFINED_LINK, [], { stored: false });
    const link = await screen.findByRole("link", { name: "guide" });
    expect(link.getAttribute("href")).toBe("https://example.com/install");
  });

  test("MDV-52 the text is drawn from the tree the server read it into", async () => {
    answerReads(["/api/v1/projects/CORE/artifacts/handbook-md"], () =>
      json({ id: "art-1", name: "Release handbook" })
    );
    answerReads(["/api/v1/artifacts/art-1/text"], () =>
      json({ markdown: "From the text.", markdown_tree: displayTree("From the tree.") })
    );
    answerReads(["/api/v1/artifacts/art-1/asks"], () => json([]));
    mounted.push(
      renderApp(
        <KeymapProvider>
          <DocumentReadView project="CORE" slug="handbook-md" />
        </KeymapProvider>,
        { path: "/projects/CORE/documents/handbook-md", client: signedInClient() }
      )
    );
    expect(await screen.findByText("From the tree.")).toBeDefined();
    expect(screen.queryByText("From the text.")).toBeNull();
  });

  test("MDV-52 a #id of one of the document's own questions links to its ask", async () => {
    const {
      thread: asked,
      issue: _on,
      ...fields
    } = issueAsk({
      id: "ask-9",
      question: "Which way round?",
    });
    answerReads(["/api/v1/references/questions"], () =>
      json({
        document: "art-1",
        questions: [{ ask: "ask-9", block_id: "q1", reference: "dispatch://CORE-7/ask/ask-9" }],
      })
    );
    answerReads(["/api/v1/asks/ask-9"], () => json({ ask: fields, ...asked }));
    await draw("See #q1 for the rollout.");
    await waitFor(
      () => document.querySelector('a[data-dispatch-ref="dispatch://CORE-7/ask/ask-9"]') !== null
    );
  });
});
