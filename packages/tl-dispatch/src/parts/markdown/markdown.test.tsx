import { afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";

import { useNotices } from "@/stores/notices";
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

/** Code a person pastes: a block in a language the highlighter does not know, then TypeScript
 *  with a keyword, a string holding markup, a number and a comment; a block that names no
 *  language; and a Mermaid diagram. */
const CODE = [
  "```klingon",
  "Qapla'",
  "```",
  "",
  "```ts",
  'const greeting = "<img src=x onerror=alert(1)>"; // say hello',
  "const count = 42;",
  "```",
  "",
  "```",
  "plain text",
  "```",
  "",
  "```mermaid",
  "graph TD; A-->B",
  "```",
].join("\n");

const mounted: { unmount(): void }[] = [];
let copied: string[] = [];
const clipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
beforeEach(() => {
  copied = [];
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: (text: string) => {
        copied.push(text);
        return Promise.resolve();
      },
    },
  });
});
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  if (clipboard === undefined) Reflect.deleteProperty(navigator, "clipboard");
  else Object.defineProperty(navigator, "clipboard", clipboard);
});

/** Draws `text` at `size`, inside `around`, once its Markdown has painted; returns the part. */
async function draw(
  size: "reading" | "compact",
  around: (body: ReactNode) => ReactNode = (body) => body,
  text = TEXT
) {
  mounted.push(
    renderApp(around(<Markdown markdown={text} size={size} tree={displayTree(text)} />))
  );
  await waitFor(() => document.querySelector(".dispatch-markdown :is(p, pre)") !== null);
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

/** One heading of each level, then a line of text. */
const HEADINGS = ["# Page", "", "## Section", "", "### Group", "", "#### Step", "", "Words."].join(
  "\n"
);

const SEMIBOLD = "var(--font-weight-semibold)";

/** A theme token's size in px, as the compiled stylesheet sets it on the root. */
async function tokenPx(value: string | undefined): Promise<number> {
  const token = /^var\((--text-[a-z0-9]+)\)$/.exec(value ?? "")?.at(1);
  if (token === undefined) throw new Error(`not a text token: ${value}`);
  const size = await restingValue(document.documentElement, [token]);
  const rem = /^([0-9.]+)rem$/.exec(size ?? "")?.at(1);
  if (rem === undefined) throw new Error(`${token} is not in rem: ${size}`);
  return Number(rem) * 16;
}

/** Each heading level's drawn size in px, and the weights they are drawn in. */
async function headingSizes() {
  const sizeOf = async (tag: string) => tokenPx(await restingValue(one(tag), ["font-size"]));
  const weights = await Promise.all(
    ["h1", "h2", "h3", "h4"].map((tag) => restingValue(one(tag), ["font-weight"]))
  );
  return {
    h1: await sizeOf("h1"),
    h2: await sizeOf("h2"),
    h3: await sizeOf("h3"),
    h4: await sizeOf("h4"),
    weights: [...new Set(weights)],
  };
}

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

  test("MDV-14 each heading is semibold and larger than the one under it: h2 above the body's size, h3 at it, and a compact body's one step down", async () => {
    await draw("reading", undefined, HEADINGS);
    const reading = await headingSizes();
    mounted.splice(0).at(0)?.unmount();
    await draw("compact", undefined, HEADINGS);
    const compact = await headingSizes();
    // A reading body is 16 px; a compact one is the 14 px of the chat and the card around it.
    expect(reading).toEqual({ h1: 20, h2: 18, h3: 16, h4: 16, weights: [SEMIBOLD] });
    expect(compact).toEqual({ h1: 18, h2: 16, h3: 14, h4: 14, weights: [SEMIBOLD] });
    for (const [body, sizes] of [
      [16, reading],
      [14, compact],
    ] as const) {
      expect(sizes.h2).toBeGreaterThan(body);
      expect(sizes.h3).toBeGreaterThanOrEqual(body);
      expect(sizes.h1).toBeGreaterThan(sizes.h2);
      expect(sizes.h2).toBeGreaterThan(sizes.h3);
    }
  });

  test("MDV-15 each heading carries an id made from its words and a block id, and a jump to it stops 64 px under the top", async () => {
    await draw("reading", undefined, "## Ship it now\n\nWords.\n\n### Build & test\n\nMore.");
    const [ship, build] = [one("h2"), one("h3")];
    expect([ship.id, build.id]).toEqual(["ship-it-now", "build-&-test"]);
    expect(ship.getAttribute("data-block-id")).not.toBe("");
    expect(ship.getAttribute("data-block-id")).not.toBe(build.getAttribute("data-block-id"));
    expect(await restingValue(ship, ["scroll-margin-top", "scroll-margin"])).toBe(
      "calc(var(--spacing) * 16)"
    );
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

  test("MDV-19 a quote is muted and upright, 16 px in, with no line and no quote marks", async () => {
    await draw("reading");
    const quote = one("blockquote");
    expect(await restingValue(quote, ["color"])).toBe("var(--muted-foreground)");
    expect(await restingValue(quote, ["font-style"])).toBe("normal");
    expect(await restingValue(quote, ["padding-inline-start", "padding-left"])).toBe(
      "calc(var(--spacing) * 4)"
    );
    expect(await restingValue(quote, ["border-inline-start-width", "border-left-width"])).toBe(
      "0px"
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

  test("MDV-22 a table's rows are the row token's 32 px, its edge cells on the text's edges, and it scrolls in its own box", async () => {
    await draw("reading");
    const table = one("table");
    expect(await restingValue(table, ["display"])).toBe("block");
    expect(await restingValue(table, ["overflow-x"])).toBe("auto");
    expect(await restingValue(table, ["max-width"])).toBe("100%");
    const cell = one("td + td");
    // A 20 px line, 6 px over and under it, in a row at least the row token high (`h-row`, which
    // the theme inlines).
    for (const each of [cell, one("th")]) {
      expect(await restingValue(each, ["height"])).toBe("calc(var(--spacing) * 8)");
      expect(await restingValue(each, ["padding-block", "padding-top"])).toBe(
        "calc(var(--spacing) * 1.5)"
      );
    }
    // The engine paints a cell's words as a paragraph, which adds no step of its own.
    const cellWords = document.querySelectorAll(".dispatch-markdown :is(th, td) > p");
    expect(cellWords.length).toBeGreaterThan(0);
    for (const words of cellWords) {
      expect(await restingValue(words, MARGIN_TOP)).toBe("0px");
      expect(await restingValue(words, MARGIN_BOTTOM)).toBe("0px");
    }
    expect(await restingValue(one("td"), ["padding-inline-start", "padding-left"])).toBe("0px");
    expect(await restingValue(cell, ["padding-inline-end", "padding-right"])).toBe("0px");
  });

  test("MDV-23 a fenced code block keeps its text, in monospace on its own block, and its code scrolls inside it", async () => {
    await draw("reading");
    const pre = one("pre");
    const code = one("pre > code");
    expect(code.textContent).toBe("make release");
    expect(await restingValue(pre, ["font-family"])).toContain("Geist Mono");
    expect(await restingValue(pre, ["position"])).toBe("relative");
    expect(await restingValue(pre, ["overflow", "overflow-x"])).toBe("hidden");
    expect(await restingValue(code, ["display"])).toBe("block");
    expect(await restingValue(code, ["overflow-x"])).toBe("auto");
  });

  test("a code block's bar comes ahead of its code, names its language and copies its code, which a toast confirms", async () => {
    await draw("reading");
    const bar = one("pre > [data-code-bar] [data-slot='code-block-bar']");
    // A screen reader reaches the language and the copy before the code they belong to.
    expect(one("pre").firstElementChild === bar.parentElement).toBe(true);
    // A row of its own over the code, never on its first line: the language at its start, the
    // copy at its end, and a line under it.
    expect(await restingValue(one("pre > [data-code-bar]"), ["display"])).toBe("block");
    expect(await restingValue(bar, ["position"])).toBeUndefined();
    expect(await restingValue(bar, ["display"])).toBe("flex");
    expect(await restingValue(bar, ["justify-content"])).toBe("space-between");
    expect(await restingValue(bar, ["border-bottom-width"])).toBe("var(--border-width)");
    expect(await restingValue(bar, ["border-color"])).toBe("var(--border)");
    expect(bar.firstElementChild?.getAttribute("data-slot")).toBe("code-block-language");
    expect(bar.lastElementChild?.querySelector("button")?.getAttribute("aria-label")).toBe(
      "Copy code"
    );
    expect(bar.querySelector("[data-slot='code-block-language']")?.textContent).toBe("sh");
    await userEvent.click(screen.getByRole("button", { name: "Copy code" }));
    expect(copied).toEqual(["make release"]);
    expect(useNotices.getState().current).toMatchObject({ text: "Copied code" });
  });

  test("code whose fence names a language is drawn as tokens, its text unchanged and its markup kept as text", async () => {
    await draw("compact", undefined, CODE);
    const code = one("pre[data-language='ts'] > code");
    await waitFor(() => code.querySelector(".token") !== null);
    const keyword = code.querySelector(".token.keyword");
    expect(keyword?.textContent).toBe("const");
    expect(await restingValue(keyword ?? code, ["color"])).toBe("var(--syntax-keyword)");
    const string = code.querySelector(".token.string");
    expect(string?.textContent).toBe('"<img src=x onerror=alert(1)>"');
    expect(await restingValue(string ?? code, ["color"])).toBe("var(--syntax-string)");
    expect(code.querySelector("img")).toBeNull();
    expect(code.querySelector(".token.number")?.textContent).toBe("42");
    expect(code.querySelector(".token.comment")?.textContent).toBe("// say hello");
    expect(code.textContent).toBe(
      'const greeting = "<img src=x onerror=alert(1)>"; // say hello\nconst count = 42;'
    );
  });

  test("code with no language, or one the highlighter does not know, stays plain; a Mermaid fence has no bar", async () => {
    await draw("compact", undefined, CODE);
    await waitFor(() => one("pre[data-language='ts'] > code").querySelector(".token") !== null);
    const blocks = [...document.querySelectorAll(".dispatch-markdown pre")];
    const plain = blocks.find((pre) => pre.textContent?.includes("plain text"));
    const unknown = one("pre[data-language='klingon']");
    for (const pre of [plain, unknown]) {
      expect(pre?.querySelector(":scope > code .token")).toBeNull();
      expect(pre?.querySelector("[data-slot='code-block-bar']")).not.toBeNull();
    }
    expect(plain?.querySelector("[data-slot='code-block-language']")).toBeNull();
    const diagram = blocks.filter((pre) => pre.textContent?.includes("graph TD"));
    for (const pre of diagram) expect(pre.querySelector("[data-code-bar]")).toBeNull();
  });
});
