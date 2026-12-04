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
