// Writes the root registry.json from this package's sources, so `shadcn add` installs the files
// as they are here.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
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
// One kind for each tier's shape (the spec's "The UI package's tiers"). A flat kind's item is one
// file; a folder's item is every file of `<dir>/<name>/`, imported through its index.ts. `at` is
// where shadcn writes the files: it rewrites `#registry/legion/components/...` to the consumer's
// components alias, and `#registry/legion/blocks/...` to `components/blocks/...`.
const KINDS = {
  ui: { dir: "src/ui", folder: false, type: "registry:ui", item: "registry:ui", at: "ui" },
  value: {
    dir: "src/components/value",
    folder: false,
    type: "registry:component",
    item: "registry:component",
    at: "components/value",
  },
  indicator: {
    dir: "src/components/indicator",
    folder: false,
    type: "registry:component",
    item: "registry:component",
    at: "components/indicator",
  },
  component: {
    dir: "src/components",
    folder: true,
    type: "registry:component",
    item: "registry:component",
    at: "components",
  },
  // A block is a layout with words of its own: a consumer installs it and edits the copy.
  block: {
    dir: "src/blocks",
    folder: true,
    type: "registry:component",
    item: "registry:block",
    at: "components/blocks",
  },
  lib: { dir: "src/lib", folder: false, type: "registry:lib", item: "registry:lib", at: "lib" },
};
type Kind = keyof typeof KINDS;
// The two flat folders inside components/, which hold no component of their own.
const FLAT_IN_COMPONENTS = new Set(["value", "indicator"]);

/** The registry file a `#registry/legion/...` import names, or undefined for any other import. */
export function registryImport(specifier: string): [Kind, string] | undefined {
  const local = specifier.match(/^#registry\/legion\/(.+)$/)?.[1];
  if (local === undefined) return undefined;
  const [first, second, third, ...more] = local.split("/");
  const found: [Kind, string | undefined] | undefined =
    more.length > 0
      ? undefined
      : first === "components" && (second === "value" || second === "indicator")
        ? [second, third]
        : third !== undefined
          ? undefined
          : first === "ui" || first === "lib"
            ? [first, second]
            : first === "components"
              ? ["component", second]
              : first === "blocks"
                ? ["block", second]
                : undefined;
  if (found?.[1] === undefined) throw new Error(`${specifier} names no registry file`);
  return [found[0], found[1]];
}

const isSource = (file: string) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file);

/** The files of one item, relative to the package: a folder's whole tree, else its one file. */
function filesOf(kind: Kind, name: string): string[] {
  const { dir, folder } = KINDS[kind];
  if (!folder) return [`${dir}/${name}${kind === "lib" ? ".ts" : ".tsx"}`];
  return readdirSync(join(pkg, dir, name), { recursive: true, encoding: "utf8" })
    .filter(isSource)
    .map((file) => `${dir}/${name}/${file.split(sep).join("/")}`)
    .sort();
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
  const seen = new Set<string>();
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    const [kind, unit] = next;
    for (const path of filesOf(kind, unit)) {
      if (seen.has(path)) continue;
      seen.add(path);
      files.push({
        path: relative(repo, join(pkg, path)),
        type: KINDS[kind].type,
        target: `@${KINDS[kind].at}/${relative(join(pkg, KINDS[kind].dir), join(pkg, path)).split(sep).join("/")}`,
      });
      for (const specifier of importsOf(read(join(pkg, path)))) {
        // A folder's files import each other relatively, and the item carries the whole folder.
        if (specifier.startsWith("./")) {
          if (!KINDS[kind].folder)
            throw new Error(`${path} imports ${specifier}, not a registry name`);
          continue;
        }
        if (specifier.startsWith("."))
          throw new Error(`${path} imports ${specifier}, outside its folder`);
        const local = registryImport(specifier);
        if (local !== undefined) {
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
  // The item's own file first (a folder's index.ts), then the files it imports.
  const [own] = filesOf(entryKind, name).sort(
    (a, b) => Number(b.endsWith("/index.ts")) - Number(a.endsWith("/index.ts"))
  );
  const entry = relative(repo, join(pkg, own ?? ""));
  return {
    name,
    type: KINDS[entryKind].item,
    dependencies: [...packages].sort(),
    files: files.sort(
      (a, b) => Number(b.path === entry) - Number(a.path === entry) || a.path.localeCompare(b.path)
    ),
  };
}

/** The names of one kind's items: the files of a flat kind, the folders of a folder kind. */
function named(kind: Kind): string[] {
  const { dir, folder } = KINDS[kind];
  const entries = readdirSync(join(pkg, dir), { withFileTypes: true });
  return (
    folder
      ? entries
          .filter(
            (entry) =>
              entry.isDirectory() && !(kind === "component" && FLAT_IN_COMPONENTS.has(entry.name))
          )
          .map((entry) => entry.name)
      : entries
          .filter((entry) => entry.isFile() && entry.name.endsWith(".tsx") && isSource(entry.name))
          .map((entry) => entry.name.slice(0, -".tsx".length))
  ).sort();
}

export function buildRegistry() {
  const problems = peerVersionProblems(manifest.peerDependencies, manifest.devDependencies);
  if (problems.length > 0) throw new Error(problems.join("\n"));
  const tokens = stylesheet("theme.css");
  const css = stylesheet("globals.css");
  const kinds: Kind[] = ["ui", "value", "indicator", "component", "block"];
  const items = kinds.flatMap((kind) =>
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
