import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { git } from "./git";
import { PACKAGE_ROOT, REPO_ROOT } from "./source";

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+)+$/;
/** Names whose case a tool or a convention reads. */
const KEPT_CASE = new Set(["README.md", "AGENTS.md", "SKILL.md", "Dockerfile"]);

test("every file and folder under src/ is named in kebab-case", () => {
  const src = join(PACKAGE_ROOT, "src");
  const named = readdirSync(src, { recursive: true, withFileTypes: true })
    .filter((entry) => !(entry.isDirectory() ? /^[a-z0-9]+(-[a-z0-9]+)*$/ : KEBAB).test(entry.name))
    .map((entry) => relative(PACKAGE_ROOT, join(entry.parentPath, entry.name)));
  expect(named).toEqual([]);
});

test("no file or folder in a folder the fork owns has an uppercase letter in its name", () => {
  const owned = readFileSync(join(REPO_ROOT, ".github/fork-allowlist.txt"), "utf8")
    .split("\n")
    .filter((line) => line.endsWith("/") && !line.startsWith("#"));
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
    .filter((path) => path.split("/").some((name) => /[A-Z]/.test(name) && !KEPT_CASE.has(name)));
  expect(named).toEqual([]);
});
