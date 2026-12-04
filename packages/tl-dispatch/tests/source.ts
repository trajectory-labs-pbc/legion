import { readFileSync } from "node:fs";
import { join } from "node:path";
import { filesUnder, type SourceFile, TEST } from "@legion/ui/test/source";

export const PACKAGE_ROOT = join(import.meta.dir, "..");
export const REPO_ROOT = join(PACKAGE_ROOT, "../..");

/** The fork allowlist's entries, each line read as `check-fork-allowlist.sh` reads it. */
export function allowlistEntries(
  allowlist = readFileSync(join(REPO_ROOT, ".github/fork-allowlist.txt"), "utf8")
): string[] {
  return allowlist
    .split("\n")
    .map((line) => line.replace(/#.*/, "").trim())
    .filter(Boolean);
}
/** Upstream's web app, whose pages this app shows and whose code the checks read. */
export const UPSTREAM_WEB = join(PACKAGE_ROOT, "../dispatch/web/src");
/** Upstream's document editor, whose classes upstream's pages draw. */
export const PROOF_EDITOR_SRC = join(PACKAGE_ROOT, "../proof-editor/src");
/** The app's sources, and the stylesheet the build compiles from them. */
export const SRC_DIR = join(PACKAGE_ROOT, "src");
export const APP_STYLESHEET = join(SRC_DIR, "styles.css");

/** Every script and stylesheet under `src/`, tests left out. */
export function sourceFiles(): SourceFile[] {
  return filesUnder(PACKAGE_ROOT, "src").filter((file) => !TEST.test(file.path));
}

/** Every test under a package's `src/`, which `sourceFiles()` leaves out. */
export function testFiles(root = PACKAGE_ROOT): SourceFile[] {
  return filesUnder(root, "src").filter((file) => TEST.test(file.path));
}

/** What the layering test reads: every script and stylesheet under `src/` and `tests/`. */
export function layeringFiles(): SourceFile[] {
  return [...filesUnder(PACKAGE_ROOT, "src"), ...filesUnder(PACKAGE_ROOT, "tests")];
}
