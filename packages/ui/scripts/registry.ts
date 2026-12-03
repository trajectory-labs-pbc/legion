// Writes the root registry.json from this package's sources, so `shadcn add` installs the files
// as they are here.

import { readFileSync, writeFileSync } from "node:fs";
import { join, posix, relative } from "node:path";
import { spawnSync } from "bun";
import postcss, { AtRule, type ChildNode, type Root, Rule } from "postcss";
import manifest from "../package.json";
import {
  importsOf,
  isFolder,
  isSource,
  LAYOUT,
  packageFiles,
  packageOf,
  type SourceFile,
  tierViolations,
  unitOf,
  viaImports,
} from "./tiers";

type CssJson = { [key: string]: string | CssJson };
type RegistryFile = { path: string; type: string; target: string };
type RegistryItem = Record<string, unknown> & { name: string; type: string };

const pkg = join(import.meta.dirname, "..");
const repo = join(pkg, "..", "..");
export const registryPath = join(repo, "registry.json");

// The consumer's own React stays theirs.
const CONSUMER_PROVIDED = new Set(["react", "react-dom"]);

// What shadcn makes of each folder of the layout (tests/tiers.md): the type of its files, the type
// of its items, and where it writes them. It rewrites `#registry/legion/components/...` to the
// consumer's components alias, and `#registry/legion/blocks/...` to `components/blocks/...`.
// Every folder but `lib` makes items.
const SHADCN = new Map([
  ["ui", { type: "registry:ui", item: "registry:ui", at: "ui" }],
  [
    "components/value",
    { type: "registry:component", item: "registry:component", at: "components/value" },
  ],
  [
    "components/indicator",
    { type: "registry:component", item: "registry:component", at: "components/indicator" },
  ],
  ["components", { type: "registry:component", item: "registry:component", at: "components" }],
  // A block is a layout with words of its own: a consumer installs it and edits the copy.
  ["blocks", { type: "registry:component", item: "registry:block", at: "components/blocks" }],
  ["lib", { type: "registry:lib", item: "registry:lib", at: "lib" }],
]);
const KINDS = LAYOUT.map(({ dir, layout }) => {
  const shadcn = SHADCN.get(dir);
  if (shadcn === undefined)
    throw new Error(`package.json's imports names ${dir}, a folder shadcn has no kind for`);
  return { dir, layout, ...shadcn };
});
if (KINDS.length !== SHADCN.size)
  throw new Error("a kind names a folder package.json's imports does not");
type Kind = (typeof KINDS)[number];

/** The kind of a unit: the folder it sits in. */
function kindOf(unit: string): Kind {
  const kind = KINDS.find(({ dir }) => dir === posix.dirname(unit));
  if (kind === undefined) throw new Error(`${unit} is in no kind's folder`);
  return kind;
}

/** The file other code imports a unit by: a folder's index.ts, else the unit's one file. */
const entryOf = (unit: string) =>
  isFolder(unit) ? `${unit}/index.ts` : `${unit}${kindOf(unit).layout}`;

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

const isSourceIn = (unit: string) => (file: SourceFile) =>
  isSource(file.path) &&
  (isFolder(unit) ? file.path.startsWith(`${unit}/`) : unitOf(file.path) === unit);

// A component item carries every file it imports, so it installs at the ref it was asked for.
export function componentItem(name: string, files: readonly SourceFile[], dir = "ui") {
  const peers: Readonly<Record<string, string>> = manifest.peerDependencies;
  const out: RegistryFile[] = [];
  const packages = new Set<string>();
  const pending = [`${dir}/${name}`];
  const seen = new Set<string>();
  for (let unit = pending.pop(); unit !== undefined; unit = pending.pop()) {
    if (seen.has(unit)) continue;
    seen.add(unit);
    const { type, at } = kindOf(unit);
    for (const file of files.filter(isSourceIn(unit))) {
      const target = `@${at}/${file.path.slice(posix.dirname(unit).length + 1)}`;
      out.push({ path: relative(repo, join(pkg, "src", file.path)), type, target });
      // The tier rules keep a relative import inside its folder, which the item carries whole,
      // and make every other import name a unit or a peer dependency.
      for (const specifier of importsOf(file.text)) {
        if (specifier.startsWith(".")) continue;
        const imported = viaImports(specifier);
        const other = imported === undefined ? undefined : unitOf(imported);
        if (other !== undefined) pending.push(other);
        const bare = packageOf(specifier);
        if (imported === undefined && !CONSUMER_PROVIDED.has(bare) && Object.hasOwn(peers, bare))
          packages.add(`${bare}@${peers[bare]}`);
      }
    }
  }
  // The item's own file first: a folder's index.ts, which is how other code enters it.
  const entry = relative(repo, join(pkg, "src", entryOf(`${dir}/${name}`)));
  return {
    name,
    type: kindOf(`${dir}/${name}`).item,
    dependencies: [...packages].sort(),
    files: out.sort(
      (a, b) => Number(b.path === entry) - Number(a.path === entry) || a.path.localeCompare(b.path)
    ),
  };
}

/** The registry: its component items from `files`, which it refuses when they break a tier rule,
 *  and the theme from the stylesheets. */
export function buildRegistry(files: readonly SourceFile[] = packageFiles()) {
  const broken = tierViolations(files).map(({ rule, path, text }) =>
    text === "" ? `${rule}: ${path}` : `${rule}: ${path}: ${text}`
  );
  if (broken.length > 0) throw new Error(broken.join("\n"));
  const problems = peerVersionProblems(manifest.peerDependencies, manifest.devDependencies);
  if (problems.length > 0) throw new Error(problems.join("\n"));
  const tokens = stylesheet("theme.css");
  const css = stylesheet("globals.css");
  const units = new Set(
    files.filter((file) => isSource(file.path)).map((file) => unitOf(file.path))
  );
  const items = KINDS.filter(({ dir }) => dir !== "lib").flatMap(({ dir }) =>
    [...units]
      .filter((unit): unit is string => unit !== undefined && posix.dirname(unit) === dir)
      .sort()
      .map((unit) => componentItem(posix.basename(unit), files, dir))
  );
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
