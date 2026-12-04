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

/** What breaks the shape of the rules: a standing rule over the cap, with no check or an owed one,
 *  an ID with two homes, a paragraph that opens with `**` but has no marker `RULE` reads, and a file
 *  with no rule. A rule is a paragraph. The paths a check names are skill-paths.test.ts's. */
function shapeFaults(files: Reference[]): string[] {
  const faults: string[] = [];
  const homes = new Map<string, string>();
  for (const { file, text } of files) {
    let rules = 0;
    for (const rule of text.split(/\n\s*\n/)) {
      const id = RULE.exec(rule)?.[1];
      if (id === undefined) {
        if (rule.startsWith("**"))
          faults.push(`${file} has ${rule.split(/\s/, 1)[0]}, not a rule marker`);
        continue;
      }
      rules += 1;
      const home = homes.get(id);
      if (home !== undefined) faults.push(`${id} is a rule in ${home} and in ${file}`);
      homes.set(id, file);
      if (file === BUILD_LIST) continue;
      const words = rule.split(/\s+/).filter(Boolean).length;
      if (words > MAX_WORDS) faults.push(`${id} has ${words} words`);
      if (!rule.includes(" Check: ")) faults.push(`${id} names no check`);
      if (rule.includes("(new)")) faults.push(`${id} names an owed check`);
    }
    if (rules === 0) faults.push(`${file} holds no rule`);
  }
  return faults;
}

const words = (count: number) => "word ".repeat(count).trim();

describe("the UI rules", () => {
  test(`each standing rule has at most ${MAX_WORDS} words and a check, and each ID one home`, () => {
    const files = references();
    expect(files.map(({ file }) => file)).toContain(BUILD_LIST);
    expect(shapeFaults(files)).toEqual([]);
  });

  test("control: a long rule, a missing or owed check, a second home, a bad marker and a file with no rule fail; a long build-list rule does not", () => {
    const standing = [
      `**XX1** ${words(57)} Check: reviewer.`,
      `**XX2** ${words(58)} Check: reviewer.`,
      `**XX3** ${words(30)}\n${words(28)} Check: reviewer.`,
      "**XX4** A part does this. Check: (new) a test.",
      "**XX5** A part does this.",
      "**XX6** Check: reviewer.",
      "**XX8**: A part does this. Check: reviewer.",
    ].join("\n\n");
    const build = ["**XX6** Check: reviewer.", `**XX7** ${words(90)} Check: (new) a test.`].join(
      "\n\n"
    );
    expect(
      shapeFaults([
        { file: "frame.md", text: standing },
        { file: BUILD_LIST, text: build },
        { file: "intro.md", text: "Text with no rule." },
      ])
    ).toEqual([
      "XX2 has 61 words",
      "XX3 has 61 words",
      "XX4 names an owed check",
      "XX5 names no check",
      "frame.md has **XX8**:, not a rule marker",
      "XX6 is a rule in frame.md and in build-list.md",
      "intro.md holds no rule",
    ]);
  });
});
