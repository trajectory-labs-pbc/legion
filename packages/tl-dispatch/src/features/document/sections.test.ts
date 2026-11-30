import { describe, expect, test } from "bun:test";

import { sectionOf, withoutTitle } from "./sections";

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

describe("withoutTitle", () => {
  test("drops the opening # heading when it is the title, so the title is printed once", () => {
    expect(withoutTitle(TEXT, "Rollout plan").startsWith("\nWhy we stage it.")).toBe(true);
    expect(withoutTitle("\n  #  Rollout  plan #\n\nWhy.", "rollout plan")).toBe("\nWhy.");
  });

  test("keeps a first heading that is not the title, a later one, and a ## heading", () => {
    expect(withoutTitle(TEXT, "Release plan")).toBe(TEXT);
    expect(withoutTitle("Lead.\n\n# Rollout plan", "Rollout plan")).toBe("Lead.\n\n# Rollout plan");
    expect(withoutTitle("## Rollout plan\n\nWhy.", "Rollout plan")).toBe("## Rollout plan\n\nWhy.");
  });
});

describe("sectionOf", () => {
  test("places a quote in the section that holds it, and none for a missing quote", () => {
    const sections = [
      { heading: undefined, markdown: "Why we stage it." },
      { heading: "Steps", markdown: "## Steps\n\n1. Drain the queue." },
      { heading: "Risks", markdown: "## Risks\n\nThe cache may go cold." },
    ];
    expect(sectionOf(sections, "cache may go cold")).toBe(2);
    expect(sectionOf(sections, "not in the text")).toBe(-1);
    expect(sectionOf(sections, undefined)).toBe(-1);
  });
});
