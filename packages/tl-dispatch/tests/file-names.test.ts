import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { git } from "./git";
import { REPO_ROOT } from "./source";

const KEBAB_FILE = /^[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+)+$/;
const KEBAB_FOLDER = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** Names whose case a tool or a convention reads. */
const KEPT_CASE = new Set(["README.md", "AGENTS.md", "SKILL.md", "Dockerfile"]);

test("each file and folder in a folder the fork owns has a kebab-case name", () => {
  // The allowlist's own parse: a comment ends a line, and a line ending in / is a fork folder.
  const owned = readFileSync(join(REPO_ROOT, ".github/fork-allowlist.txt"), "utf8")
    .split("\n")
    .map((line) => line.replace(/#.*/, "").trim())
    .filter((line) => line.endsWith("/"));
  expect(owned).toContain("packages/tl-dispatch/");
  const files = git([
    "ls-files",
    "-z",
    "--cached",
    "--others",
    "--exclude-standard",
    "--",
    ...owned,
  ]);
  expect(files.err).toBe("");
  const named = files.out
    .split("\0")
    .filter(Boolean)
    .filter((path) =>
      path.split("/").some((name, index, names) => {
        if (name.startsWith(".") || KEPT_CASE.has(name)) return false;
        return !(index === names.length - 1 ? KEBAB_FILE : KEBAB_FOLDER).test(name);
      })
    );
  expect(named).toEqual([]);
});
