import type { ElementContent, RootContent } from "hast";
import bash from "refractor/bash";
import { refractor } from "refractor/core";
import css from "refractor/css";
import diff from "refractor/diff";
import go from "refractor/go";
import javascript from "refractor/javascript";
import json from "refractor/json";
import jsx from "refractor/jsx";
import markdown from "refractor/markdown";
import python from "refractor/python";
import sql from "refractor/sql";
import tsx from "refractor/tsx";
import typescript from "refractor/typescript";
import yaml from "refractor/yaml";

// The languages a code block is highlighted in, with their aliases (`sh`, `ts`, `py`, `yml`, …).
// This module is its own chunk, loaded at the first code block that names a language.
for (const language of [
  bash,
  css,
  diff,
  go,
  javascript,
  json,
  jsx,
  markdown,
  python,
  sql,
  tsx,
  typescript,
  yaml,
]) {
  refractor.register(language);
}

/** A highlighter token as an element: its classes, then its text as text, never as markup. */
function toNode(node: RootContent | ElementContent): Node {
  if (node.type === "text") return document.createTextNode(node.value);
  if (node.type !== "element") return document.createTextNode("");
  const span = document.createElement("span");
  const names = node.properties.className;
  if (Array.isArray(names)) span.className = names.join(" ");
  span.append(...node.children.map(toNode));
  return span;
}

/** Draws `code`'s text as the highlighter's tokens for `language`, and says whether it knew the
 *  language; a language it does not know leaves the code as it is. The text is unchanged. */
export function highlight(code: HTMLElement, language: string): boolean {
  if (!refractor.registered(language)) return false;
  const tree = refractor.highlight(code.textContent ?? "", language);
  code.replaceChildren(...tree.children.map(toNode));
  return true;
}
