import { describe, expect, test } from "bun:test";

import { documentSections, sectionOf } from "./sections";

const TEXT = [
  "# Rollout plan",
  "",
  "Why we stage it.",
  "",
  "## Steps",
  "",
  "1. Drain the queue.",
  "",
  "```md",
  "## not a heading inside a fence",
  "```",
  "",
  "## Risks",
  "",
  "The cache may go cold.",
].join("\n");

describe("documentSections", () => {
  test("cuts at each second-level heading outside a code fence", () => {
    const sections = documentSections(TEXT);
    expect(sections.map((section) => section.heading)).toEqual([undefined, "Steps", "Risks"]);
    expect(sections[1]?.markdown).toContain("## not a heading inside a fence");
  });

  test("places a quote in the section that holds it, and none for a missing quote", () => {
    const sections = documentSections(TEXT);
    expect(sectionOf(sections, "cache may go cold")).toBe(2);
    expect(sectionOf(sections, "not in the text")).toBe(-1);
    expect(sectionOf(sections, undefined)).toBe(-1);
  });
});
