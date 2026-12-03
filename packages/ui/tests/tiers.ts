// The UI package's tiers as rules over its imports. `tiers.test.ts` checks the package's files
// against them, and `tiers.md` gives the reason for each rule and the questions that place a file.

import { readdirSync, readFileSync } from "node:fs";
import { join, posix, sep } from "node:path";
import manifest from "../package.json";
import { importsOf } from "../scripts/registry";

/** Each rule. `tiers.md` has a heading that names each one. */
export const RULES = [
  "top-folders",
  "ui-files",
  "imports-resolve",
  "own-tier-or-lower",
  "helpers-import-no-tier",
  "only-tests-import-test",
  "nothing-outside-the-package",
  "through-the-index",
  "no-own-index",
  "index-only-at-the-root",
  "no-cycles",
] as const;

export type Rule = (typeof RULES)[number];

/** The tiers, lowest first: a file imports only from its own tier or a lower one. */
const TIERS = ["ui", "components", "blocks"] as const;
/** The folders outside the tiers: each tier may import `lib` and `styles`, and only a test `test`. */
const HELPERS = ["lib", "styles"] as const;
/** The flat folders of `components/`, one file for each part. */
const FLAT = ["components/value", "components/indicator"];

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

/** The libraries the package never imports: data, routing, the browser's stores, the wire types. */
const REFUSED_PACKAGES =
  /^(@tanstack\/|react-router|zustand|@legion\/contracts|@upstream-dispatch|@\/)/;

export interface TierViolation {
  rule: Rule;
  file: string;
  text: string;
}

/** A file of the package: its path from `src/`, with `/`, and its text. */
export interface SourceFile {
  path: string;
  text: string;
}

const SRC = join(import.meta.dir, "..", "src");
const SCRIPT = /\.tsx?$/;
const isTest = (path: string) => /\.test\.tsx?$/.test(path);

/** Every script under `src/`. */
export function packageFiles(): SourceFile[] {
  return readdirSync(SRC, { recursive: true, encoding: "utf8" })
    .map((file) => file.split(sep).join("/"))
    .filter((path) => SCRIPT.test(path))
    .sort()
    .map((path) => ({ path, text: readFileSync(join(SRC, path), "utf8") }));
}

/** The folder `components/<name>` or `blocks/<name>` a path is in, if any. */
function folderOf(path: string): string | undefined {
  const [top, name, ...rest] = path.split("/");
  if (rest.length === 0 || (top !== "components" && top !== "blocks")) return undefined;
  const folder = `${top}/${name}`;
  return FLAT.includes(folder) ? undefined : folder;
}

const tierOf = (path: string) => path.split("/")[0] ?? "";
const rank = (top: string) => TIERS.indexOf(top as (typeof TIERS)[number]);

/** The file `#registry/legion/...` names through `package.json`'s `imports`, longest prefix first. */
function viaImports(specifier: string): string | undefined {
  const patterns = Object.entries(manifest.imports).sort(([a], [b]) => b.length - a.length);
  for (const [pattern, target] of patterns) {
    const prefix = pattern.slice(0, pattern.indexOf("*"));
    if (specifier.startsWith(prefix))
      return target.replace("*", specifier.slice(prefix.length)).replace(/^\.\/src\//, "");
  }
  return undefined;
}

/** The file an import names, from `src/`: `package` for a file of the package outside `src/`
 *  (its scripts), `outside` for a path that leaves the package. */
function resolveIn(
  specifier: string,
  from: string,
  paths: ReadonlySet<string>
): string | "package" | "outside" | undefined {
  if (specifier.startsWith("#")) {
    const file = viaImports(specifier);
    return file !== undefined && paths.has(file) ? file : undefined;
  }
  const base = posix.join(posix.dirname(from), specifier);
  if (base.startsWith("../..")) return "outside";
  if (base.startsWith("..")) return "package";
  return [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((path) => paths.has(path));
}

/** The import cycles between the folders of one tier, each as its folders in order. */
function cycles(edges: ReadonlyMap<string, ReadonlySet<string>>): string[][] {
  const found: string[][] = [];
  const done = new Set<string>();
  const walk = (folder: string, path: string[]) => {
    for (const next of edges.get(folder) ?? []) {
      const at = path.indexOf(next);
      if (at >= 0) found.push([...path.slice(at), next]);
      else if (!done.has(next)) walk(next, [...path, next]);
    }
    done.add(folder);
  };
  for (const folder of [...edges.keys()].sort()) if (!done.has(folder)) walk(folder, [folder]);
  return found;
}

export function tierViolations(files: readonly SourceFile[]): TierViolation[] {
  const found: TierViolation[] = [];
  const add = (rule: Rule, file: string, text: string) => found.push({ rule, file, text });
  const paths = new Set(files.map((file) => file.path));

  const tops = new Set(files.map((file) => tierOf(file.path)));
  for (const top of [...tops].sort())
    if (![...TIERS, ...HELPERS, "test"].includes(top)) add("top-folders", top, "no tier holds it");

  const ui = files
    .filter((file) => tierOf(file.path) === "ui" && !isTest(file.path))
    .map((file) => file.path.replace(/^ui\//, "").replace(SCRIPT, ""));
  for (const name of ui)
    if (!UI_FILES.includes(name)) add("ui-files", `ui/${name}`, "not in UI_FILES");

  const edges = new Map<string, Set<string>>();
  for (const file of files) {
    const top = tierOf(file.path);
    const own = folderOf(file.path);
    if (file.path.endsWith("/index.ts") && (own === undefined || file.path !== `${own}/index.ts`))
      add("index-only-at-the-root", file.path, "an index.ts away from a folder's root");
    for (const specifier of importsOf(file.text)) {
      if (!specifier.startsWith(".") && !specifier.startsWith("#")) {
        if (REFUSED_PACKAGES.test(specifier))
          add("nothing-outside-the-package", file.path, specifier);
        continue;
      }
      const target = resolveIn(specifier, file.path, paths);
      if (target === "outside" || (target === "package" && !isTest(file.path))) {
        add("nothing-outside-the-package", file.path, specifier);
        continue;
      }
      if (target === "package") continue;
      if (target === undefined) {
        add("imports-resolve", file.path, specifier);
        continue;
      }
      const targetTop = tierOf(target);
      if (targetTop === "test" && !isTest(file.path) && top !== "test")
        add("only-tests-import-test", file.path, specifier);
      if (
        (HELPERS as readonly string[]).includes(top) &&
        rank(targetTop) >= 0 &&
        !isTest(file.path)
      )
        add("helpers-import-no-tier", file.path, specifier);
      if (rank(top) >= 0 && rank(targetTop) > rank(top))
        add("own-tier-or-lower", file.path, specifier);
      const folder = folderOf(target);
      if (folder === undefined) continue;
      if (folder === own) {
        if (target === `${folder}/index.ts`) add("no-own-index", file.path, specifier);
      } else {
        if (target !== `${folder}/index.ts`) add("through-the-index", file.path, specifier);
        if (own !== undefined && tierOf(own) === tierOf(folder)) {
          const out = edges.get(own) ?? new Set<string>();
          edges.set(own, out.add(folder));
        }
      }
    }
  }
  for (const cycle of cycles(edges)) add("no-cycles", cycle[0] ?? "", cycle.join(" -> "));
  return found;
}
