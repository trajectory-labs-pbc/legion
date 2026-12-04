import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

/** A script or a stylesheet: its path from a package's root, with `/`, and its text. */
export interface SourceFile {
  path: string;
  text: string;
}

const SOURCE = /\.(tsx?|[cm]?jsx?|css)$/;

/** A test file, by its name or path. */
export const TEST = /\.test\.[cm]?[jt]sx?$/;

/** Every script and stylesheet under `dir` of `root`, by path from `root`. */
export function filesUnder(root: string, dir: string): SourceFile[] {
  const files: SourceFile[] = [];
  for (const entry of readdirSync(join(root, dir), { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !SOURCE.test(entry.name)) continue;
    const absolute = join(entry.parentPath, entry.name);
    files.push({
      path: relative(root, absolute).split(sep).join("/"),
      text: readFileSync(absolute, "utf8"),
    });
  }
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

/** Where the design rules find this package: they name a file by its path from the app's root,
 *  as one compile of the app reads both packages. */
export const UI_FROM_APP = "../ui/";

/** This package's scripts and stylesheets, as the design rules name them: tests, test helpers and
 *  cn's generated tables left out. The tables hold class names as data, as Tailwind is told too. */
export function uiSourceFiles(): SourceFile[] {
  return filesUnder(join(import.meta.dir, "../.."), "src")
    .filter(
      (file) =>
        !TEST.test(file.path) &&
        !file.path.startsWith("src/test/") &&
        file.path !== "src/lib/cn-tables.ts"
    )
    .map((file) => ({ ...file, path: `${UI_FROM_APP}${file.path}` }));
}
