import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { readFileSync } from "node:fs";
import { recordOutlineClass } from "@legion/ui/lib/record-frame";
import { compile } from "@tailwindcss/node";
import { screen } from "@testing-library/react";

import { KeymapProvider } from "@/upstream/shell";
import { renderApp } from "../../../tests/app";
import { parseCss, specificity, split } from "../../../tests/css";
import { answerReads, json, waitFor } from "../../../tests/network";
import { settle } from "../../../tests/react";
import { APP_STYLESHEET, SRC_DIR } from "../../../tests/source";
import { signedInClient } from "../../../tests/writes";
import { DocumentReadView } from "./read-view";

/** A document as a person writes one: a lead, two sections, a link, a code block whose `##` line
 *  is code and no heading, and a table. */
const HANDBOOK = [
  "How the team ships a release.",
  "",
  "## Install",
  "",
  "Read the [install guide](https://example.com/install) first.",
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

const mounted: { unmount(): void }[] = [];
const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  for (const cleanup of cleanups.splice(0)) cleanup();
});

/** Draws the read view of a document holding `markdown`, once its Markdown has painted. */
async function draw(markdown: string) {
  answerReads(["/api/v1/projects/CORE/artifacts/handbook-md"], () =>
    json({ id: "art-1", name: "Release handbook" })
  );
  answerReads(["/api/v1/artifacts/art-1/text"], () => json({ markdown }));
  answerReads(["/api/v1/artifacts/art-1/asks"], () => json([]));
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

  test("the outline lists the ## headings in order, and not a ## line inside a code block", async () => {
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

  test("a link in the text is underlined at rest", async () => {
    await draw(HANDBOOK);
    const link = screen.getByRole("link", { name: "install guide" });
    const decoration = await restingValue(link, ["text-decoration", "text-decoration-line"]);
    expect(decoration).toBe("underline");
  });
});
