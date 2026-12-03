// The UI package's tiers as rules over where its files sit and what they import. The registry
// script refuses a tree that breaks one, `tests/tiers.test.ts` checks each rule, and
// `tests/tiers.md` gives the reason for each and the questions that place a new file.

import { lstatSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { spawnSync } from "bun";
import ts from "typescript";
import manifest from "../package.json";

/** Each rule. `tests/tiers.md` has a heading that names each one. */
export const RULES = [
  "placement",
  "ui-files",
  "imports-resolve",
  "own-tier-or-lower",
  "helpers-import-no-tier",
  "only-tests-import-test",
  "nothing-outside-the-package",
  "through-the-index",
  "no-own-index",
  "one-index-at-the-root",
  "one-name-per-item",
  "no-cycles",
] as const;

export type Rule = (typeof RULES)[number];

/** The tiers, lowest first: a file imports only from its own tier or a lower one. */
const TIERS: readonly string[] = ["ui", "components", "blocks"];
/** The folders outside the tiers: each tier may import `lib`, and only a test `test`. */
const HELPERS: readonly string[] = ["lib", "styles"];

/** The files of `ui/`: the ones `shadcn add` writes, and two the fork wrote that they import. */
export const UI_FILES = [
  "alert",
  "alert-dialog",
  "avatar",
  "badge",
  "breadcrumb",
  "button",
  "card",
  "checkbox",
  "collapsible",
  "combobox",
  "context-menu",
  "dialog",
  "drawer",
  "dropdown-menu",
  "heading",
  "hover-card",
  "input",
  "input-group",
  "kbd",
  "label",
  "modal-surface-context",
  "popover",
  "radio-group",
  "select",
  "separator",
  "sheet",
  "skeleton",
  "slider",
  "spinner",
  "switch",
  "table",
  "tabs",
  "textarea",
  "toggle",
  "toggle-group",
  "tooltip",
];

export interface TierViolation {
  rule: Rule;
  /** The file, the folder or the top folder that breaks the rule. */
  path: string;
  text: string;
}

/** A file of `src/`: its path from `src/`, with `/`, and its text. */
export interface SourceFile {
  path: string;
  text: string;
  /** A symbolic link, whose text is not read. */
  link?: boolean;
}

const SRC = join(import.meta.dir, "..", "src");
const SCRIPT = /\.tsx?$/;
const INDEX = /(^|\/)index\.[jt]sx?$/;

/** The files of `src/` git sees: the tracked ones, and the untracked ones no ignore rule excludes,
 *  with the text of each script. A tool's cache, an editor's swap file or an empty folder is not
 *  the package's, and a link is one file. */
export function packageFiles(root = SRC): SourceFile[] {
  const listed = spawnSync(
    ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    {
      cwd: root,
    }
  );
  if (listed.exitCode !== 0) throw new Error(`git ls-files in ${root}: ${listed.stderr}`);
  return [...new Set(listed.stdout.toString().split("\0"))]
    .filter((path) => path !== "")
    .sort()
    .flatMap((path) => {
      // A tracked file deleted from the working tree is gone; a link is kept, even a dangling one.
      const stat = lstatSync(join(root, path), { throwIfNoEntry: false });
      if (stat === undefined) return [];
      if (stat.isSymbolicLink()) return [{ path, text: "", link: true }];
      return [{ path, text: SCRIPT.test(path) ? readFileSync(join(root, path), "utf8") : "" }];
    });
}

/** Every module a source imports: static, side-effect, dynamic and type-only imports. */
export const importsOf = (text: string): string[] =>
  ts.preProcessFile(text, true, true).importedFiles.map((file) => file.fileName);

/** The package an import names: `@scope/name` or `name`, without a subpath. */
export const packageOf = (specifier: string): string =>
  specifier
    .split("/")
    .slice(0, specifier.startsWith("@") ? 2 : 1)
    .join("/");

/** The layout, from `package.json`'s `imports`: each target names a flat folder, which holds a
 *  `<name>.tsx` or `<name>.ts` for each unit, or a folder kind, which holds `<name>/index.ts`. */
export const LAYOUT = Object.values(manifest.imports).map((target) => {
  const [dir, layout] = target.slice("./src/".length).split("/*");
  return { dir: dir ?? "", layout: layout === "/index.ts" ? "folder" : (layout ?? "") };
});
const FLAT_DIRS = LAYOUT.filter((kind) => kind.layout !== "folder").map((kind) => kind.dir);
const FOLDER_DIRS = LAYOUT.filter((kind) => kind.layout === "folder").map((kind) => kind.dir);
const PATTERNS = Object.entries(manifest.imports).sort(([a], [b]) => b.length - a.length);

/** The unit a path belongs to: a flat folder's file without its extension, or a folder kind's
 *  `<dir>/<name>`. Undefined for a path no kind holds, such as `test/` or a loose file. */
export function unitOf(path: string): string | undefined {
  if (FLAT_DIRS.includes(posix.dirname(path))) return path.replace(/\.[^./]+$/, "");
  for (const dir of FOLDER_DIRS) {
    const [name, ...rest] = path.slice(dir.length + 1).split("/");
    if (path.startsWith(`${dir}/`) && rest.length > 0 && !FLAT_DIRS.includes(`${dir}/${name}`))
      return `${dir}/${name}`;
  }
  return undefined;
}

export const isFolder = (unit: string | undefined): unit is string =>
  unit !== undefined && FOLDER_DIRS.includes(posix.dirname(unit));
const tierOf = (path: string) => path.split("/")[0] ?? "";
const isTestCode = (path: string) => /\.test\.tsx?$/.test(path) || tierOf(path) === "test";
/** A script an item ships: not a test, and not a test's helper. */
export const isSource = (path: string) => SCRIPT.test(path) && !isTestCode(path);

type Target =
  | { kind: "file"; path: string }
  | { kind: "library"; name: string }
  | { kind: "package" }
  | { kind: "outside" }
  | { kind: "missing" };

/** The file `#registry/legion/...` names through `package.json`'s `imports`, longest key first. */
export function viaImports(specifier: string): string | undefined {
  for (const [pattern, target] of PATTERNS) {
    const prefix = pattern.slice(0, pattern.indexOf("*"));
    if (specifier.startsWith(prefix))
      return target.replaceAll("*", specifier.slice(prefix.length)).replace(/^\.\/src\//, "");
  }
  return undefined;
}

/** What an import of `from` names. A relative path is taken from the package's root, so a path
 *  that leaves `src/` and comes back is a file of `src/`. */
function resolve(specifier: string, from: string, paths: ReadonlySet<string>): Target {
  if (specifier.startsWith("/")) return { kind: "outside" };
  if (specifier.startsWith("#")) {
    const file = viaImports(specifier);
    return file !== undefined && paths.has(file)
      ? { kind: "file", path: file }
      : { kind: "missing" };
  }
  if (!specifier.startsWith(".")) return { kind: "library", name: packageOf(specifier) };
  const full = posix.join("src", posix.dirname(from), specifier);
  if (full === ".." || full.startsWith("../")) return { kind: "outside" };
  if (!full.startsWith("src/")) return { kind: "package" };
  const base = full.slice("src/".length);
  const file = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((path) =>
    paths.has(path)
  );
  return file === undefined ? { kind: "missing" } : { kind: "file", path: file };
}

/** The rules where a file of a top folder some tier holds sits breaks. */
function placementRules({ path, link }: SourceFile): Rule[] {
  const top = tierOf(path);
  if (top === "test" || top === "styles") return [];
  const unit = unitOf(path);
  if (unit === undefined || !SCRIPT.test(path) || link === true) return ["placement"];
  const rules: Rule[] = [];
  const layout = LAYOUT.find((kind) => kind.dir === posix.dirname(path))?.layout;
  if (layout !== undefined && SCRIPT.test(path) && !path.endsWith(layout)) rules.push("placement");
  if (top === "ui" && !isTestCode(path) && !UI_FILES.includes(posix.basename(unit)))
    rules.push("ui-files");
  if (INDEX.test(path) && !(isFolder(unit) && path === `${unit}/index.ts`))
    rules.push("one-index-at-the-root");
  return rules;
}

/** The rules one import of `from`, in the unit `own`, breaks. */
function importRules(
  from: string,
  own: string | undefined,
  specifier: string,
  target: Target
): Rule[] {
  const test = isTestCode(from);
  switch (target.kind) {
    case "outside":
      return ["nothing-outside-the-package"];
    case "package":
      return test ? [] : ["nothing-outside-the-package"];
    case "missing":
      return ["imports-resolve"];
    case "library": {
      const peer = Object.hasOwn(manifest.peerDependencies, target.name);
      return target.name === manifest.name || (!test && !peer)
        ? ["nothing-outside-the-package"]
        : [];
    }
  }
  const to = target.path;
  const top = tierOf(from);
  const toTop = tierOf(to);
  const other = unitOf(to);
  const crossing = own === undefined || other !== own;
  const rules: Rule[] = [];
  if (isTestCode(to) && !test) rules.push("only-tests-import-test");
  if (HELPERS.includes(top) && TIERS.includes(toTop) && !test) rules.push("helpers-import-no-tier");
  if (TIERS.indexOf(toTop) > TIERS.indexOf(top) && TIERS.includes(top))
    rules.push("own-tier-or-lower");
  const relative = specifier.startsWith(".");
  if (
    crossing &&
    ((relative && !test && !isTestCode(to)) || (isFolder(other) && to !== `${other}/index.ts`))
  )
    rules.push("through-the-index");
  if (!crossing && !test && isFolder(own) && to === `${own}/index.ts`) rules.push("no-own-index");
  return rules;
}

/** The import cycles between the units of one tier, each as its units in order. */
function cycles(edges: ReadonlyMap<string, ReadonlySet<string>>): string[][] {
  const found: string[][] = [];
  const done = new Set<string>();
  const walk = (unit: string, path: string[]) => {
    for (const next of edges.get(unit) ?? []) {
      const at = path.indexOf(next);
      if (at >= 0) found.push([...path.slice(at), next]);
      else if (!done.has(next)) walk(next, [...path, next]);
    }
    done.add(unit);
  };
  for (const unit of [...edges.keys()].sort()) if (!done.has(unit)) walk(unit, [unit]);
  return found;
}

export function tierViolations(files: readonly SourceFile[]): TierViolation[] {
  const found: TierViolation[] = [];
  const paths = new Set(files.map((file) => file.path));
  const edges = new Map<string, Set<string>>();
  const tops = [...TIERS, ...HELPERS, "test"];
  for (const top of new Set(files.map((file) => tierOf(file.path))))
    if (!tops.includes(top)) found.push({ rule: "placement", path: top, text: "no tier holds it" });
  const folders = new Set(files.map((file) => unitOf(file.path)).filter(isFolder));
  for (const folder of folders)
    if (!paths.has(`${folder}/index.ts`))
      found.push({ rule: "one-index-at-the-root", path: folder, text: "no index.ts" });
  // shadcn installs an item by its name alone, so two items of the tiers cannot share one.
  const items = new Set(
    files
      .filter((file) => TIERS.includes(tierOf(file.path)) && isSource(file.path))
      .map((file) => unitOf(file.path))
  );
  const names = [...items].flatMap((unit) => (unit === undefined ? [] : [posix.basename(unit)]));
  for (const name of new Set(names.filter((name, index) => names.indexOf(name) !== index)))
    found.push({ rule: "one-name-per-item", path: name, text: "two items" });
  for (const file of files) {
    if (!tops.includes(tierOf(file.path))) continue;
    for (const rule of placementRules(file)) found.push({ rule, path: file.path, text: "" });
    if (!SCRIPT.test(file.path)) continue;
    const own = unitOf(file.path);
    const shipped = !isTestCode(file.path);
    for (const specifier of importsOf(file.text)) {
      const target = resolve(specifier, file.path, paths);
      for (const rule of importRules(file.path, own, specifier, target))
        found.push({ rule, path: file.path, text: specifier });
      const other = target.kind === "file" ? unitOf(target.path) : undefined;
      if (shipped && own !== undefined && other !== undefined && own !== other)
        if (tierOf(own) === tierOf(other)) edges.set(own, (edges.get(own) ?? new Set()).add(other));
    }
  }
  for (const cycle of cycles(edges))
    found.push({ rule: "no-cycles", path: cycle[0] ?? "", text: cycle.join(" -> ") });
  return found;
}
