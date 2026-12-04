import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT } from "./source";

const REFERENCES = join(REPO_ROOT, ".agents/skills/ui-design-system/references");
/** The rules for parts not built yet: no word cap, and their checks may be owed. */
const BUILD_LIST = "build-list.md";
const RULE = /^\*\*([A-Z]{2}\d+)\*\* /;
const MAX_WORDS = 60;

interface Reference {
  file: string;
  text: string;
}

function references(): Reference[] {
  return readdirSync(REFERENCES)
    .filter((file) => file.endsWith(".md"))
    .map((file) => ({ file, text: readFileSync(join(REFERENCES, file), "utf8") }));
}

/** What breaks the shape of the rules: a standing rule over the cap or with an owed check, and an
 *  ID with two homes. */
function shapeFaults(files: Reference[]): string[] {
  const faults: string[] = [];
  const homes = new Map<string, string>();
  for (const { file, text } of files) {
    for (const line of text.split("\n")) {
      const id = RULE.exec(line)?.[1];
      if (id === undefined) continue;
      const home = homes.get(id);
      if (home !== undefined) faults.push(`${id} is a rule in ${home} and in ${file}`);
      homes.set(id, file);
      if (file === BUILD_LIST) continue;
      const words = line.split(/\s+/).filter(Boolean).length;
      if (words > MAX_WORDS) faults.push(`${id} has ${words} words`);
      if (line.includes("(new)")) faults.push(`${id} names an owed check`);
    }
  }
  return faults;
}

const words = (count: number) => Array.from({ length: count }, () => "word").join(" ");

describe("the UI rules", () => {
  test("each standing rule has at most 60 words and a check that exists, and each ID one home", () => {
    const files = references();
    expect(files.map(({ file }) => file)).toContain(BUILD_LIST);
    expect(shapeFaults(files)).toEqual([]);
  });

  test("control: a long rule, an owed check and a second home fail; a long build-list rule does not", () => {
    const standing = [
      `**XX1** ${words(59)}`,
      `**XX2** ${words(60)}`,
      "**XX3** A part does this. Check: (new) a test.",
      `**XX4** ${words(3)}`,
    ].join("\n\n");
    const build = [`**XX4** ${words(3)}`, `**XX5** ${words(90)} Check: (new) a test.`].join("\n\n");
    expect(
      shapeFaults([
        { file: "frame.md", text: standing },
        { file: BUILD_LIST, text: build },
      ])
    ).toEqual([
      "XX2 has 61 words",
      "XX3 names an owed check",
      "XX4 is a rule in frame.md and in build-list.md",
    ]);
  });
});
