// A collapsible block's head line: a button whose own Enter and Space collapse and expand it.
import { buttonVariants } from "@legion/ui/components/button";
import { headingVariants, textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import type { Node } from "@milkdown/kit/prose/model";

import { textOf } from "./compare";

/** The attribute of a head's row, which holds its block's id. */
export const FOLD_HEAD_ATTRIBUTE = "data-reading-aids-fold-head";

/** The class of a block with a head, whose own kind label the head replaces (`aids.css`). */
export const HEADED_CLASS = "reading-aids-headed";

/** The attribute of the span that shows the start of the block's text. */
const START_ATTRIBUTE = "data-reading-aids-fold-start";

const KINDS: Readonly<Record<string, string>> = {
  check: "Check",
  plan_task: "Plan task",
  requirement: "Requirement",
};

/** The block types that collapse to a head line. */
export const FOLDING_TYPES: ReadonlySet<string> = new Set(Object.keys(KINDS));

/** The characters of a block's text that its head line keeps. */
const START_LENGTH = 160;

const MINTED_ID = /^[\da-f]{8}-[\da-f]{4}-/i;

export const kindOf = (node: Node): string => KINDS[node.type.name] ?? node.type.name;

/** The start of a block's text, as its head line shows it. */
export const startOf = (node: Node): string => textOf(node).slice(0, START_LENGTH);

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

/** Lucide's icon `name` at a button's start, as lucide-react draws it; a test pins the two. */
function lucideIcon(name: string, path: string, className: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NAMESPACE, "svg");
  const attributes: Readonly<Record<string, string>> = {
    "aria-hidden": "true",
    class: `lucide lucide-${name} text-muted-foreground ${className}`,
    "data-icon": "inline-start",
    fill: "none",
    height: "24",
    stroke: "currentColor",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "stroke-width": "2",
    viewBox: "0 0 24 24",
    width: "24",
    xmlns: SVG_NAMESPACE,
  };
  for (const [key, value] of Object.entries(attributes)) svg.setAttribute(key, value);
  const line = document.createElementNS(SVG_NAMESPACE, "path");
  line.setAttribute("d", path);
  svg.append(line);
  return svg;
}

function span(className: string, text: string): HTMLSpanElement {
  const element = document.createElement("span");
  element.className = className;
  element.textContent = text;
  return element;
}

/** A row outside the text that collapses or expands: one ghost button the width of the column. */
export function foldRow(
  tag: "div" | "li",
  {
    attribute,
    blockId,
    buttonClass,
    className,
    expanded,
  }: {
    attribute: string;
    blockId: string;
    buttonClass: string;
    className: string;
    expanded: boolean;
  }
): { button: HTMLButtonElement; row: HTMLElement } {
  const row = document.createElement(tag);
  row.className = className;
  row.setAttribute(attribute, blockId);
  row.setAttribute("contenteditable", "false");
  const button = document.createElement("button");
  button.type = "button";
  button.className = cn(
    buttonVariants({ size: "sm", variant: "ghost" }),
    "w-full justify-start",
    buttonClass
  );
  button.setAttribute("aria-expanded", String(expanded));
  row.append(button);
  return { button, row };
}

/** The head's row: one button with the kind and number, and the text's start when collapsed. */
export function foldHead(
  node: Node,
  blockId: string,
  folded: boolean,
  toggle: (blockId: string) => void
) {
  const { button, row } = foldRow("div", {
    attribute: FOLD_HEAD_ATTRIBUTE,
    blockId,
    buttonClass: "group",
    className: "reading-aids-fold-head",
    expanded: !folded,
  });
  button.append(
    // Lucide's chevrons: right while collapsed, down while open.
    lucideIcon("chevron-right", "m9 18 6-6-6-6", "group-aria-expanded:hidden"),
    lucideIcon("chevron-down", "m6 9 6 6 6-6", "hidden group-aria-expanded:block"),
    span(
      cn(headingVariants({ size: "label", tone: "muted" }), "reading-aids-fold-kind"),
      kindOf(node)
    )
  );
  if (!MINTED_ID.test(blockId)) {
    button.append(span(textVariants({ size: "caption", tone: "muted" }), blockId));
  }
  const start = span(
    cn(textVariants(), "min-w-0 truncate group-aria-expanded:hidden"),
    startOf(node)
  );
  start.setAttribute(START_ATTRIBUTE, "");
  button.append(start);
  button.addEventListener("click", () => toggle(blockId));
  return row;
}

/** Shows on each head of `root` whether its block is open, and the start of its text now. */
export function syncHeads(
  root: HTMLElement,
  folded: ReadonlySet<string>,
  starts: ReadonlyMap<string, string>
): void {
  for (const row of root.querySelectorAll(`[${FOLD_HEAD_ATTRIBUTE}]`)) {
    const blockId = row.getAttribute(FOLD_HEAD_ATTRIBUTE);
    const button = row.querySelector("button");
    if (blockId === null || button === null) continue;
    const expanded = String(!folded.has(blockId));
    if (button.getAttribute("aria-expanded") !== expanded) {
      button.setAttribute("aria-expanded", expanded);
    }
    const start = button.querySelector(`[${START_ATTRIBUTE}]`);
    const text = starts.get(blockId);
    if (start !== null && text !== undefined && start.textContent !== text)
      start.textContent = text;
  }
}
