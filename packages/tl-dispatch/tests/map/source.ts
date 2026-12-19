// Reads upstream's sources and this app's route files where the checks need code as written.
import { existsSync, readdirSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { openingOf, parseScript } from "@legion/ui/test/typescript";
import ts from "typescript";
import { REPO_ROOT, SRC_DIR, UPSTREAM_WEB } from "../source";

export const upstreamAppFile = join(UPSTREAM_WEB, "app.tsx");
/** Upstream's routes as data: each route's paths and the page it draws, or where it redirects. */
export const upstreamRouteData = join(UPSTREAM_WEB, "route-data.ts");
/** The component upstream's router draws for each route of route-data.ts. */
export const upstreamRouteTable = join(UPSTREAM_WEB, "route-table.tsx");

/** The route file of a page in the route map: `src/features/<id>/route.tsx`. */
export const routeFile = (id: string) => join(SRC_DIR, "features", id, "route.tsx");

/** The roots of a page's files in this app: its feature, and its upstream view, a file or a folder. */
export const pageRoots = (id: string) => [
  join(SRC_DIR, "features", id),
  join(SRC_DIR, "upstream", "views", id),
];

/** Upstream's scripts under `dir`, tests and fixtures (`__fixtures__/`, `*-fixture(s).ts`) aside. */
export function upstreamScripts(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
    .filter((entry) => !/(\.test|-fixtures?)\.tsx?$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
    .filter(
      (file) =>
        !relative(dir, file)
          .split(sep)
          .some((part) => part === "__tests__" || part === "__fixtures__")
    )
    .sort();
}

/** Every view file under upstream's `features/`: each `.tsx` that is not a test or a fixture. */
export function featureViews(): string[] {
  return upstreamScripts(join(UPSTREAM_WEB, "features"))
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => relative(UPSTREAM_WEB, file));
}

export const tagName = (source: ts.SourceFile, node: ts.Node): string | undefined =>
  openingOf(node)?.tagName.getText(source);

/** A name that is the identifier itself, not a property or attribute name beside it. */
function isReference(node: ts.Identifier): boolean {
  const parent = node.parent;
  return !(
    (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
    (ts.isJsxAttribute(parent) && parent.name === node) ||
    (ts.isPropertyAssignment(parent) && parent.name === node)
  );
}

/** Each name a file declares or imports at the top level, with its declaration; an import has none. */
export function topLevelNames(source: ts.SourceFile): Map<string, ts.Statement | undefined> {
  const names = new Map<string, ts.Statement | undefined>();
  for (const statement of source.statements) {
    if (ts.isImportDeclaration(statement) && statement.importClause) {
      const clause = statement.importClause;
      // A type loads nothing, so no copy follows it.
      if (clause.isTypeOnly) continue;
      if (clause.name) names.set(clause.name.text, undefined);
      const bindings = clause.namedBindings;
      if (bindings && ts.isNamespaceImport(bindings)) names.set(bindings.name.text, undefined);
      if (bindings && ts.isNamedImports(bindings)) {
        for (const element of bindings.elements) {
          if (!element.isTypeOnly) names.set(element.name.text, undefined);
        }
      }
    } else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name)) names.set(declaration.name.text, statement);
      }
    } else if (
      (ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) &&
      statement.name
    ) {
      names.set(statement.name.text, statement);
    }
  }
  return names;
}

/** The initializer of a top-level `const <name>`, if the file has one. */
export function constantOf(source: ts.SourceFile, name: string): ts.Expression | undefined {
  const statement = topLevelNames(source).get(name);
  if (statement === undefined || !ts.isVariableStatement(statement)) return undefined;
  return statement.declarationList.declarations.find(
    (declaration) => ts.isIdentifier(declaration.name) && declaration.name.text === name
  )?.initializer;
}

/** Each named import of a file: the name it binds, the module it names and the name it takes there. */
export function namedImports(
  source: ts.SourceFile
): { name: string; from: string; imported: string }[] {
  return source.statements.flatMap((statement) => {
    const bindings = ts.isImportDeclaration(statement)
      ? statement.importClause?.namedBindings
      : undefined;
    if (!ts.isImportDeclaration(statement) || !bindings || !ts.isNamedImports(bindings)) return [];
    const from = (statement.moduleSpecifier as ts.StringLiteral).text;
    return bindings.elements.map((element) => ({
      name: element.name.text,
      from,
      imported: (element.propertyName ?? element.name).text,
    }));
  });
}

/** A top-level part of an upstream file, which is named from the repository's root. */
export interface RouteTarget {
  file: string;
  part: string;
}

/** The module beside route-table.tsx that a relative import names, if there is one. */
function routingModule(file: string, from: string): string | undefined {
  if (!from.startsWith("./")) return undefined;
  const base = join(dirname(file), from);
  if (dirname(base) !== UPSTREAM_WEB) return undefined;
  return [`${base}.tsx`, `${base}.ts`].find((path) => existsSync(path));
}

/**
 * Each top-level name of route-table.tsx that the component of a route refers to
 * (`ROUTE_COMPONENTS`), such as a page's loader, and each one the declarations of those refer to
 * in turn. An import from a module beside route-table.tsx, such as the Inbox page's, is followed
 * into that module, so the imports a page's body draws there are targets too: those modules hold
 * what app.tsx once held.
 */
export function routeTargets(): RouteTarget[] {
  const found = new Map<string, RouteTarget>();
  const visitFile = (file: string, root: string): void => {
    const source = parseScript(file);
    const declared = topLevelNames(source);
    const imports = new Map(namedImports(source).map((entry) => [entry.name, entry]));
    const add = (name: string): void => {
      const target = { file: relative(REPO_ROOT, file), part: name };
      const key = `${target.file}\0${name}`;
      if (found.has(key)) return;
      found.set(key, target);
      const declaration = declared.get(name);
      if (declaration) collect(declaration);
      const binding = imports.get(name);
      const module = binding && routingModule(file, binding.from);
      if (binding && module) visitFile(module, binding.imported);
    };
    const collect = (node: ts.Node): void => {
      if (ts.isIdentifier(node) && declared.has(node.text) && isReference(node)) add(node.text);
      ts.forEachChild(node, collect);
    };
    add(root);
  };
  visitFile(upstreamRouteTable, "ROUTE_COMPONENTS");
  return [...found.values()].sort(
    (a, b) => a.file.localeCompare(b.file) || a.part.localeCompare(b.part)
  );
}
