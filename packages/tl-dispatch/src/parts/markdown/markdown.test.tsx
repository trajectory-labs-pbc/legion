import { afterEach, beforeAll, describe, expect, test } from "bun:test";
import type { ReactNode } from "react";

import { renderApp } from "../../../tests/app";
import { restingValue } from "../../../tests/cascade";
import { waitFor } from "../../../tests/network";
import { displayTree, warmMarkdownRenderer } from "../../../tests/upstream";
import { Markdown } from "./markdown";

// The look of a body is what the app's own stylesheet gives the HTML upstream's engine paints,
// read through the cascade: the UI package's prose rules, upstream's, Typography's and the fork's.

/** A text as a person writes one: a heading first, then a lead, a list with a nested list, a
 *  numbered list from 3, a quote, a table with a right-aligned column, a rule and a code block. */
const TEXT = [
  "## Release",
  "",
  "How the team ships.",
  "",
  "- Build",
  "  - Test",
  "- Ship",
  "",
  "3. Tag",
  "4. Push",
  "",
  "> Ship on a Tuesday.",
  "",
  "| Step | Minutes |",
  "| --- | ---: |",
  "| Build | 12 |",
  "| Ship | 3 |",
  "",
  "---",
  "",
  "```sh",
  "make release",
  "```",
  "",
  "The end.",
].join("\n");

beforeAll(async () => {
  await warmMarkdownRenderer();
});

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
});

/** Draws `TEXT` at `size`, inside `around`, once its Markdown has painted; returns the part. */
async function draw(
  size: "reading" | "compact",
  around: (body: ReactNode) => ReactNode = (body) => body
) {
  mounted.push(
    renderApp(around(<Markdown markdown={TEXT} size={size} tree={displayTree(TEXT)} />))
  );
  await waitFor(() => document.querySelector(".dispatch-markdown p") !== null);
  const part = document.querySelector(".legion-markdown");
  const body = document.querySelector(".dispatch-markdown");
  if (part === null || body === null) throw new Error("no Markdown body");
  return { part, body };
}

const one = (selector: string): Element => {
  const found = document.querySelector(`.dispatch-markdown ${selector}`);
  if (found === null) throw new Error(`no ${selector} in the body`);
  return found;
};

const MARGIN_TOP = ["margin-top", "margin-block", "margin"];
const MARGIN_BOTTOM = ["margin-bottom", "margin-block", "margin"];
const STEP = "calc(var(--spacing) * 3)";

describe("Markdown", () => {
  test("MDV-10 a compact body takes the size of the text around it, in the text colour; a trace step's takes the step's colour", async () => {
    const { part, body } = await draw("compact");
    expect(await restingValue(part, ["font-size"])).toBeUndefined();
    expect(await restingValue(body, ["font-size"])).toBe("inherit");
    expect(await restingValue(part, ["color"])).toBe("var(--foreground)");
    mounted.splice(0).at(0)?.unmount();
    const step = await draw("compact", (body) => (
      <div data-slot="trace-collapsible-content">{body}</div>
    ));
    expect(await restingValue(step.part, ["color"])).toBe("inherit");
  });

  test("MDV-11 a reading body is the reading recipe: 16 px running text on a relaxed line", async () => {
    const { part } = await draw("reading");
    expect(await restingValue(part, ["font-size"])).toBe("var(--text-base)");
    expect(await restingValue(part, ["line-height"])).toBe("var(--leading-relaxed)");
  });

  test.each([
    "reading",
    "compact",
  ] as const)("MDV-12 a %s body's first block, a heading, meets its top edge, and its last its bottom", async (size) => {
    const { body } = await draw(size);
    const first = body.firstElementChild;
    const last = body.lastElementChild;
    if (first === null || last === null) throw new Error("an empty body");
    expect(first.tagName).toBe("H2");
    expect(await restingValue(first, MARGIN_TOP)).toBe("0");
    expect(await restingValue(last, MARGIN_BOTTOM)).toBe("0");
  });

  test("MDV-13 paragraphs, lists, quotes, tables and code blocks are one 12 px step apart", async () => {
    await draw("reading");
    for (const selector of ["p", "ul", "ol", "blockquote", "table", "pre"]) {
      expect(await restingValue(one(selector), MARGIN_TOP), selector).toBe(STEP);
      expect(await restingValue(one(selector), MARGIN_BOTTOM), selector).toBe(STEP);
    }
  });

  test("MDV-16 lists keep their markers, nesting and start number, muted, 24 px in and 4 px apart", async () => {
    await draw("reading");
    expect(one("ul > li > ul > li").textContent).toBe("Test");
    expect(one("ol").getAttribute("start")).toBe("3");
    const item = one("ul > li");
    expect(await restingValue(item, ["color"], { pseudo: "::marker" })).toBe(
      "var(--muted-foreground)"
    );
    const numbered = one("ol > li");
    expect(await restingValue(numbered, ["font-variant-numeric"], { pseudo: "::marker" })).toBe(
      "tabular-nums"
    );
    expect(await restingValue(one("ul"), ["padding-inline-start", "padding-left"])).toBe(
      "calc(var(--spacing) * 6)"
    );
    expect(await restingValue(item, ["padding-inline-start", "padding-left"])).toBe("0px");
    expect(await restingValue(item, MARGIN_TOP)).toBe("var(--spacing)");
    expect(await restingValue(one("li > ul"), MARGIN_TOP)).toBe("var(--spacing)");
  });

  test("MDV-19 a quote is muted and upright, 16 px in, with a 2 px line in the edge colour", async () => {
    await draw("reading");
    const quote = one("blockquote");
    expect(await restingValue(quote, ["color"])).toBe("var(--muted-foreground)");
    expect(await restingValue(quote, ["font-style"])).toBe("normal");
    expect(await restingValue(quote, ["padding-inline-start", "padding-left"])).toBe(
      "calc(var(--spacing) * 4)"
    );
    expect(await restingValue(quote, ["border-inline-start-width", "border-left-width"])).toBe(
      "2px"
    );
    expect(await restingValue(quote, ["border-color", "border-inline-start-color"])).toBe(
      "var(--border)"
    );
    expect(await restingValue(one("blockquote p"), ["content"], { pseudo: "::before" })).toBe(
      "none"
    );
  });

  test("MDV-20 a thematic break is a rule in the edge colour", async () => {
    await draw("reading");
    expect(await restingValue(one("hr"), ["border-color"])).toBe("var(--border)");
  });

  test("MDV-21 a table draws its header and body rows, each column's alignment, and a hairline under the header and between rows", async () => {
    await draw("reading");
    const heads = [...document.querySelectorAll(".dispatch-markdown th")];
    expect(heads.map((head) => head.textContent)).toEqual(["Step", "Minutes"]);
    // The engine paints the header row as the body's first row, marked as the header.
    const rows = [...document.querySelectorAll(".dispatch-markdown tr:not([data-is-header])")];
    expect(rows.map((row) => row.textContent)).toEqual(["Build12", "Ship3"]);
    const [step, minutes] = [...(rows.at(0)?.children ?? [])];
    if (step === undefined || minutes === undefined) throw new Error("no cells");
    expect(await restingValue(step, ["text-align"])).toBe("start");
    expect(await restingValue(minutes, ["text-align"])).toBe("right");
    expect(await restingValue(one("th + th"), ["text-align"])).toBe("right");
    expect(await restingValue(one("th"), ["border-bottom-width"])).toBe("var(--border-width)");
    expect(await restingValue(one("th"), ["color"])).toBe("var(--muted-foreground)");
    const second = rows.at(1);
    if (second === undefined) throw new Error("no second row");
    expect(await restingValue(second, ["border-top-width"])).toBe("var(--border-width)");
  });

  test("MDV-22 a table's rows are 36 px, its edge cells on the text's edges, and it scrolls in its own box", async () => {
    await draw("reading");
    const table = one("table");
    expect(await restingValue(table, ["display"])).toBe("block");
    expect(await restingValue(table, ["overflow-x"])).toBe("auto");
    expect(await restingValue(table, ["max-width"])).toBe("100%");
    const cell = one("td + td");
    expect(await restingValue(cell, ["padding-block", "padding-top"])).toBe(
      "calc(var(--spacing) * 2)"
    );
    expect(await restingValue(one("td"), ["padding-inline-start", "padding-left"])).toBe("0px");
    expect(await restingValue(cell, ["padding-inline-end", "padding-right"])).toBe("0px");
  });
});
