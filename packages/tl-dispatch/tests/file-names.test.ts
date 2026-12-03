import { expect, test } from "bun:test";
import { git } from "./git";
import { allowlistEntries } from "./source";

const KEBAB_FILE = /^[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+)+$/;
const KEBAB_FOLDER = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** Names whose case a tool or a convention reads. */
const KEPT_CASE = new Set(["README.md", "AGENTS.md", "SKILL.md", "Dockerfile"]);

test("each file and folder in a folder the fork owns has a kebab-case name", () => {
  // An allowlist line that ends in / is a folder the fork owns.
  const owned = allowlistEntries().filter((entry) => entry.endsWith("/"));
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
  expect(files.ok).toBe(true);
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
