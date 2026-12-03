// Writes the root registry.json from this package's sources, so `shadcn add` installs the files
// as they are here.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative, sep } from "node:path";
import { spawnSync } from "bun";
import postcss, { AtRule, type ChildNode, type Root, Rule } from "postcss";
import ts from "typescript";
import manifest from "../package.json";

type CssJson = { [key: string]: string | CssJson };
type RegistryFile = { path: string; type: string; target: string };
type RegistryItem = Record<string, unknown> & { name: string; type: string };

const pkg = join(import.meta.dirname, "..");
const repo = join(pkg, "..", "..");
export const registryPath = join(repo, "registry.json");

// The consumer's own React stays theirs.
const CONSUMER_PROVIDED = new Set(["react", "react-dom"]);
// One kind for each tier's shape (README.md). A flat kind's unit is one file; a folder kind's unit
// is every file of `<dir>/<name>/`, entered through its index.ts. `at` is where shadcn writes the
// files: it rewrites `#registry/legion/components/...` to the consumer's components alias, and
// `#registry/legion/blocks/...` to `components/blocks/...`. Every kind but `lib` makes items.
const KINDS = {
  ui: { dir: "src/ui", layout: ".tsx", type: "registry:ui", item: "registry:ui", at: "ui" },
  value: {
    dir: "src/components/value",
    layout: ".tsx",
    type: "registry:component",
    item: "registry:component",
    at: "components/value",
  },
  indicator: {
    dir: "src/components/indicator",
    layout: ".tsx",
    type: "registry:component",
    item: "registry:component",
    at: "components/indicator",
  },
  component: {
    dir: "src/components",
    layout: "folder",
    type: "registry:component",
    item: "registry:component",
    at: "components",
  },
  // A block is a layout with words of its own: a consumer installs it and edits the copy.
  block: {
    dir: "src/blocks",
    layout: "folder",
    type: "registry:component",
    item: "registry:block",
    at: "components/blocks",
  },
  lib: { dir: "src/lib", layout: ".ts", type: "registry:lib", item: "registry:lib", at: "lib" },
} as const;
type Kind = keyof typeof KINDS;
const ITEM_KINDS = (Object.keys(KINDS) as Kind[]).filter((kind) => kind !== "lib");
const kindOfDir = new Map<string, Kind>(
  Object.entries(KINDS).map(([kind, { dir }]) => [dir, kind as Kind])
);

const posixPath = (path: string) => path.split(sep).join("/");

/** The unit a `#registry/legion/...` import of `from` names, resolved through package.json's
 *  `imports`, or undefined for any other import. */
function registryImport(specifier: string, from: string): [Kind, string] | undefined {
  if (!specifier.startsWith("#registry/legion/")) return undefined;
  let file: string;
  try {
    file = posixPath(relative(pkg, Bun.resolveSync(specifier, dirname(join(pkg, from)))));
  } catch (error) {
    throw new Error(`${from} imports ${specifier}, which names no registry file`, { cause: error });
  }
  const folder = file.endsWith("/index.ts");
  const unit = folder ? posix.dirname(file) : file.replace(/\.tsx?$/, "");
  const kind = kindOfDir.get(posix.dirname(unit));
  if (kind === undefined || (KINDS[kind].layout === "folder") !== folder)
    throw new Error(`${from} imports ${specifier}, which names no registry file`);
  return [kind, posix.basename(unit)];
}

const isSource = (file: string) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file);

/** The file other code imports a unit by: a folder's index.ts, else the unit's one file. */
function entryOf(kind: Kind, name: string): string {
  const { dir, layout } = KINDS[kind];
  return layout === "folder" ? `${dir}/${name}/index.ts` : `${dir}/${name}${layout}`;
}

/** The files of one unit, relative to the package: a folder's whole tree, else its one file. */
function filesOf(kind: Kind, name: string): string[] {
  const { dir, layout } = KINDS[kind];
  if (layout !== "folder") return [entryOf(kind, name)];
  const files = readdirSync(join(pkg, dir, name), { recursive: true, encoding: "utf8" })
    .filter(isSource)
    .map((file) => `${dir}/${name}/${posixPath(file)}`)
    .sort();
  if (!files.includes(entryOf(kind, name))) throw new Error(`${dir}/${name} has no index.ts`);
  return files;
}

/** Each peer dependency at another version than the one the package is developed against. */
export function peerVersionProblems(
  peers: Readonly<Record<string, string>>,
  devs: Readonly<Record<string, string>>
): string[] {
  return Object.entries(peers).flatMap(([name, version]) =>
    CONSUMER_PROVIDED.has(name) || devs[name] === version
      ? []
      : [`peerDependencies has ${name}@${version}, devDependencies ${devs[name] ?? "nothing"}`]
  );
}

export function toJson(nodes: ChildNode[]): CssJson {
  const out: CssJson = {};
  for (const node of nodes) {
    if (node.type === "decl") out[node.prop] = node.value;
    else if (node.type === "rule" || node.type === "atrule") {
      const key =
        node.type === "rule"
          ? node.selector
          : `@${node.name}${node.params ? ` ${node.params}` : ""}`;
      // A second rule under one key would replace the first in the JSON.
      if (Object.hasOwn(out, key)) throw new Error(`two rules share ${key}`);
      out[key] = toJson(node.nodes ?? []);
    }
  }
  return out;
}

function variables(rule: Rule): Record<string, string> {
  return Object.fromEntries(
    rule.nodes.flatMap((node) =>
      node.type === "decl" && node.prop.startsWith("--") ? [[node.prop.slice(2), node.value]] : []
    )
  );
}

/** A rule without its variables, which the theme item carries as cssVars. */
const withoutVariables = (rule: Rule): Rule =>
  rule.clone({
    nodes: rule.nodes.filter((node) => node.type !== "decl" || !node.prop.startsWith("--")),
  });

function atRule(css: Root, name: string, params: string): AtRule {
  const found = css.nodes.find(
    (node) => node instanceof AtRule && node.name === name && node.params === params
  );
  if (!(found instanceof AtRule)) throw new Error(`the stylesheet has no @${name} ${params}`);
  return found;
}

function rule(css: Root, selector: string): Rule {
  const found = css.nodes.find((node) => node instanceof Rule && node.selector === selector);
  if (!(found instanceof Rule)) throw new Error(`the stylesheet has no ${selector} rule`);
  return found;
}

// The font items set the fonts, so the theme leaves out the base rules that apply them.
const appliesFont = (node: ChildNode): boolean =>
  node instanceof Rule &&
  node.nodes.some((child) => child instanceof AtRule && /\bfont-/.test(child.params));

// theme.css holds the tokens; globals.css adds the dark variant and the base rules.
const stylesheet = (name: string): Root =>
  postcss.parse(readFileSync(join(pkg, "src/styles", name), "utf8"));

function themeVariable(tokens: Root, name: string): string {
  const found = (atRule(tokens, "theme", "inline").nodes ?? []).find(
    (node) => node.type === "decl" && node.prop === name
  );
  if (found?.type !== "decl") throw new Error(`the theme has no ${name}`);
  return found.value;
}

/** The selector of the base rule that applies `utility`, on one line. */
function baseSelector(css: Root, utility: string): string {
  const found = (atRule(css, "layer", "base").nodes ?? []).find(
    (node) =>
      node instanceof Rule &&
      node.nodes.some((child) => child instanceof AtRule && child.params === utility)
  );
  if (!(found instanceof Rule)) throw new Error(`no base rule applies ${utility}`);
  return found.selectors.join(", ");
}

// The font stacks and the mono selector are the stylesheets' own, so an installed font matches.
const fontItems = (tokens: Root, css: Root): RegistryItem[] => [
  {
    name: "font-geist",
    type: "registry:font",
    title: "Geist",
    dependencies: [
      `@fontsource-variable/geist@${manifest.dependencies["@fontsource-variable/geist"]}`,
    ],
    font: {
      family: themeVariable(tokens, "--font-sans"),
      provider: "google",
      import: "Geist",
      variable: "--font-sans",
      dependency: "@fontsource-variable/geist",
    },
  },
  {
    name: "font-geist-mono",
    type: "registry:font",
    title: "Geist Mono",
    dependencies: [
      `@fontsource-variable/geist-mono@${manifest.dependencies["@fontsource-variable/geist-mono"]}`,
    ],
    font: {
      family: themeVariable(tokens, "--font-mono"),
      provider: "google",
      import: "Geist_Mono",
      variable: "--font-mono",
      selector: baseSelector(css, "font-mono"),
      dependency: "@fontsource-variable/geist-mono",
    },
  },
];

function themeItem(tokens: Root, css: Root): RegistryItem {
  const theme = Object.fromEntries(
    (atRule(tokens, "theme", "inline").nodes ?? []).flatMap((node) =>
      node.type === "decl" && !node.prop.startsWith("--font-")
        ? [[node.prop.slice(2), node.value]]
        : []
    )
  );
  // One base layer: the stylesheet's rules without the font ones, then the theme's own.
  const base = atRule(css, "layer", "base");
  const baseRules = [
    ...(base.nodes ?? []).filter((node) => !appliesFont(node)),
    ...(atRule(tokens, "layer", "base").nodes ?? []),
  ];
  const light = rule(tokens, ":root");
  const dark = rule(tokens, ".dark");
  return {
    name: "theme",
    type: "registry:theme",
    title: "Theme",
    description:
      "Light and dark colours, a focus colour, corners from one radius, two shadows, text smoothed on the root, the wrap-balance and wrap-pretty utilities, and a dark variant that follows the OS setting unless the root has .light, or a .dark class.",
    cssVars: { theme, light: variables(light), dark: variables(dark) },
    css: toJson([
      atRule(css, "custom-variant", "dark"),
      withoutVariables(light),
      withoutVariables(dark),
      atRule(tokens, "media", "(prefers-color-scheme: dark)"),
      // The split view's columns: a class for each whole percent of its pane.
      atRule(tokens, "source", 'inline("split-pane-{30..80}")'),
      base.clone({ nodes: baseRules }),
      // The theme's own utilities: the type recipes and the tooltip name them.
      ...tokens.nodes.filter((node) => node instanceof AtRule && node.name === "utility"),
    ]),
  };
}

/** Every module a source imports: static, side-effect, dynamic and type-only imports. */
const importsOf = (text: string): string[] =>
  ts.preProcessFile(text, true, true).importedFiles.map((file) => file.fileName);

const readSource = (path: string): string => readFileSync(path, "utf8");

// A component item carries every file it imports, so it installs at the ref it was asked for.
export function componentItem(name: string, read = readSource, entryKind: Kind = "ui") {
  const peers = new Map(Object.entries(manifest.peerDependencies));
  const files: RegistryFile[] = [];
  const packages = new Set<string>();
  const pending: [Kind, string][] = [[entryKind, name]];
  const seenUnits = new Set<string>();
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    const [kind, unit] = next;
    if (seenUnits.has(`${kind}:${unit}`)) continue;
    seenUnits.add(`${kind}:${unit}`);
    const { dir, layout, type, at } = KINDS[kind];
    const unitFiles = filesOf(kind, unit);
    for (const path of unitFiles) {
      files.push({
        path: relative(repo, join(pkg, path)),
        type,
        target: `@${at}/${path.slice(dir.length + 1)}`,
      });
      for (const specifier of importsOf(read(join(pkg, path)))) {
        // A folder's files import each other relatively, and the item carries the whole folder.
        if (specifier.startsWith(".")) {
          const imported = posix.join(posix.dirname(path), specifier);
          const sibling = unitFiles.find((file) => file.replace(/\.tsx?$/, "") === imported);
          if (sibling === undefined || sibling.endsWith("/index.ts"))
            throw new Error(
              `${path} imports ${specifier}: a file imports only its own folder's other files, never its index.ts`
            );
          continue;
        }
        const local = registryImport(specifier, path);
        if (local !== undefined) {
          if (local[0] === kind && local[1] === unit && layout === "folder")
            throw new Error(`${path} imports ${specifier}, its own folder's index.ts`);
          pending.push(local);
          continue;
        }
        const bare = specifier.startsWith("@")
          ? specifier.split("/").slice(0, 2).join("/")
          : (specifier.split("/")[0] ?? specifier);
        if (CONSUMER_PROVIDED.has(bare)) continue;
        const version = peers.get(bare);
        if (version === undefined)
          throw new Error(`${path} imports ${bare}, not a peer dependency`);
        packages.add(`${bare}@${version}`);
      }
    }
  }
  // The item's own file first: a folder's index.ts, which is how other code enters it.
  const entry = relative(repo, join(pkg, entryOf(entryKind, name)));
  return {
    name,
    type: KINDS[entryKind].item,
    dependencies: [...packages].sort(),
    files: files.sort(
      (a, b) => Number(b.path === entry) - Number(a.path === entry) || a.path.localeCompare(b.path)
    ),
  };
}

/** The names of one kind's items: the files of a flat kind, and the folders of a folder kind
 *  that are not another kind's folder. */
function named(kind: Kind): string[] {
  const { dir, layout } = KINDS[kind];
  const entries = readdirSync(join(pkg, dir), { withFileTypes: true });
  // A file the kind cannot hold would get no item and no export path, so it fails here.
  const misplaced = entries.filter((entry) =>
    layout === "folder"
      ? !entry.isDirectory()
      : !entry.isFile() || (isSource(entry.name) && !entry.name.endsWith(layout))
  );
  if (misplaced.length > 0)
    throw new Error(`${dir} cannot hold ${misplaced.map((entry) => entry.name).join(", ")}`);
  return (
    layout === "folder"
      ? entries.filter((entry) => !kindOfDir.has(`${dir}/${entry.name}`)).map((entry) => entry.name)
      : entries
          .filter((entry) => isSource(entry.name))
          .map((entry) => entry.name.slice(0, -layout.length))
  ).sort();
}

export function buildRegistry() {
  const problems = peerVersionProblems(manifest.peerDependencies, manifest.devDependencies);
  if (problems.length > 0) throw new Error(problems.join("\n"));
  const tokens = stylesheet("theme.css");
  const css = stylesheet("globals.css");
  const items = ITEM_KINDS.flatMap((kind) =>
    named(kind).map((name) => componentItem(name, readSource, kind))
  );
  // shadcn installs an item by its name alone, so two kinds cannot share one.
  const names = items.map((item) => item.name);
  const twice = names.filter((name, index) => names.indexOf(name) !== index);
  if (twice.length > 0) throw new Error(`two items are named ${twice.join(", ")}`);
  return {
    $schema: "https://ui.shadcn.com/schema/registry.json",
    name: "legion",
    homepage: "https://github.com/<owner>/<repo>",
    items: [themeItem(tokens, css), ...fontItems(tokens, css), ...items],
  };
}

if (import.meta.main) {
  writeFileSync(registryPath, `${JSON.stringify(buildRegistry(), null, 2)}\n`);
  const format = spawnSync(["bunx", "biome", "format", "--write", registryPath], { cwd: pkg });
  if (format.exitCode !== 0) throw new Error(format.stderr.toString());
}
