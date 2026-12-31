import { readFileSync } from "node:fs";
import { relative } from "node:path";
import { parseScript } from "@legion/ui/test/typescript";
import ts from "typescript";
import { pages } from "@/app/routes";
import type { Page } from "@/navigation/page";
import { firstMatch, routerPath } from "@/navigation/router-path";
import { filesWith, importsOf, resolutionCache } from "../imports";
import { UPSTREAM_WEB } from "../source";
import { canonical } from "./copies";
import {
  constantOf,
  namedImports,
  routeFile,
  tagName,
  upstreamAppFile,
  upstreamRouteData,
  upstreamScripts,
} from "./source";

export interface RouteEntry {
  path: string;
  /** The JSX the route renders, as written, in the form `canonical` gives. */
  element: string;
}

export interface ForkRoute extends RouteEntry {
  page: string;
  server: Page["server"];
}

/** The string a constant holds, followed through named imports. */
function stringConstant(source: ts.SourceFile, name: string): string {
  const value = constantOf(source, name);
  if (value !== undefined && ts.isStringLiteralLike(value)) return value.text;
  const binding = namedImports(source).find((entry) => entry.name === name);
  const target = binding && importsOf(source.fileName, filesWith(), resolutionCache());
  const file = target?.find((entry) => entry.specifier === binding?.from)?.file;
  if (binding && file) return stringConstant(parseScript(file), binding.imported);
  throw new Error(`${source.fileName}: ${name} is not a string constant`);
}

function stringValue(source: ts.SourceFile, node: ts.Expression): string {
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isIdentifier(node)) return stringConstant(source, node.text);
  throw new Error(`${source.fileName}: cannot read a path from ${node.getText(source)}`);
}

function jsxText(source: ts.SourceFile, node: ts.Node): string {
  if (ts.isJsxExpression(node) && node.expression) return jsxText(source, node.expression);
  if (ts.isParenthesizedExpression(node)) return jsxText(source, node.expression);
  if (ts.isJsxSelfClosingElement(node) || ts.isJsxElement(node)) return canonical(node, source);
  throw new Error(`${source.fileName}: a route element is not JSX: ${node.getText(source)}`);
}

/** The fields of an entry of upstream's ROUTES the route map reads or may leave aside. */
const ROUTE_FIELDS = new Set([
  "id",
  "paths",
  "module",
  "component",
  "load",
  "redirectTo",
  "screen",
  // Upstream starts loading its Markdown engine by it; the route draws the same element.
  "markdown",
]);

/** An expression without its `as const` and `satisfies` wrappers. */
function bare(node: ts.Expression): ts.Expression {
  if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) return bare(node.expression);
  return ts.isParenthesizedExpression(node) ? bare(node.expression) : node;
}

/** `jsx` in the form `canonical` gives. */
function canonicalJsx(jsx: string): string {
  const source = parseScript("element.tsx", `const element = ${jsx};`);
  const [statement] = source.statements;
  const value =
    statement && ts.isVariableStatement(statement)
      ? statement.declarationList.declarations[0]?.initializer
      : undefined;
  if (value === undefined) throw new Error(`cannot read ${jsx}`);
  return canonical(value, source);
}

/**
 * Every route of upstream's ROUTES, one per path: a page's element is its component, and a
 * redirect's the `<Navigate>` its component draws (route-redirect.tsx).
 */
export function upstreamRoutes(file = upstreamRouteData, text?: string): RouteEntry[] {
  const source = parseScript(file, text);
  const list = constantOf(source, "ROUTES");
  const entries = list && bare(list);
  if (!entries || !ts.isArrayLiteralExpression(entries)) {
    throw new Error(`${file}: ROUTES is not an array the route map can read`);
  }
  return entries.elements.flatMap((entry) => {
    if (!ts.isObjectLiteralExpression(entry)) {
      throw new Error(`${file}: a route is not an object: ${entry.getText(source).slice(0, 60)}`);
    }
    const fields = new Map<string, ts.Expression>();
    for (const field of entry.properties) {
      const name = ts.isSpreadAssignment(field) ? "{...}" : field.name.getText(source);
      if (!ts.isPropertyAssignment(field) || !ROUTE_FIELDS.has(name)) {
        throw new Error(`${file}: a route has ${name}, which the route map cannot hold`);
      }
      fields.set(name, field.initializer);
    }
    const paths = fields.get("paths");
    const component = fields.get("component");
    if (!paths || !ts.isArrayLiteralExpression(paths) || !component) {
      throw new Error(`${file}: a route without paths or a component`);
    }
    const redirect = fields.get("redirectTo");
    const element = canonicalJsx(
      redirect === undefined
        ? `<${stringValue(source, component)} />`
        : `<Navigate replace to=${JSON.stringify(stringValue(source, redirect))} />`
    );
    return paths.elements.map((path) => ({ path: stringValue(source, path), element }));
  });
}

/** Whether `node` is inside app.tsx's `DASHBOARD_ROUTES`, the routes it draws from ROUTES. */
function inDashboardRoutes(source: ts.SourceFile, node: ts.Node): boolean {
  const routes = constantOf(source, "DASHBOARD_ROUTES");
  return routes !== undefined && node.pos >= routes.pos && node.end <= routes.end;
}

/**
 * Ways upstream's web app could route that `upstreamRoutes` would not read: app.tsx's routes
 * drawn from anything but ROUTES, or a `useRoutes` call, a `<Routes>` or a `<Route>` anywhere
 * but those routes.
 */
export function routingProblems(
  files: readonly { file: string; text: string }[] = upstreamScripts(UPSTREAM_WEB).map((file) => ({
    file,
    text: readFileSync(file, "utf8"),
  }))
): string[] {
  const problems: string[] = [];
  for (const { file, text } of files) {
    const source = parseScript(file, text);
    const where = relative(UPSTREAM_WEB, file);
    const app = file === upstreamAppFile;
    if (app) {
      const routes = constantOf(source, "DASHBOARD_ROUTES");
      const [drawn] = routes && ts.isCallExpression(routes) ? routes.arguments : [];
      if (
        !drawn ||
        !ts.isCallExpression(drawn) ||
        drawn.expression.getText(source) !== "ROUTES.flatMap"
      ) {
        problems.push(
          `${where}: DASHBOARD_ROUTES is not drawn from ROUTES, which the route map reads`
        );
      }
    }
    const visit = (node: ts.Node): void => {
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === "useRoutes" &&
        !(
          app &&
          node.arguments.map((argument) => argument.getText(source)).join() === "DASHBOARD_ROUTES"
        )
      ) {
        problems.push(`${where}: routes through useRoutes, which the route map does not read`);
      }
      const tag = tagName(source, node);
      if (tag === "Routes") {
        problems.push(`${where}: has a <Routes>, and the route map reads only ROUTES`);
      }
      if (tag === "Route" && !(app && inDashboardRoutes(source, node))) {
        problems.push(`${where}: has a <Route> outside the routes app.tsx draws from ROUTES`);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return problems;
}

function property(
  source: ts.SourceFile,
  object: ts.ObjectLiteralExpression,
  name: string
): ts.Expression {
  for (const entry of object.properties) {
    if (ts.isPropertyAssignment(entry) && entry.name.getText(source) === name) {
      return entry.initializer;
    }
  }
  throw new Error(`${source.fileName}: no ${name} in ${object.getText(source).slice(0, 60)}`);
}

/** The element a route draws: `pageRoute({ element, ... })`, in place or as a top-level constant. */
function routeElement(source: ts.SourceFile, node: ts.Expression): string {
  const call = ts.isIdentifier(node) ? constantOf(source, node.text) : node;
  const [route] = call && ts.isCallExpression(call) ? call.arguments : [];
  if (
    !call ||
    !ts.isCallExpression(call) ||
    call.expression.getText(source) !== "pageRoute" ||
    route === undefined ||
    !ts.isObjectLiteralExpression(route)
  ) {
    throw new Error(`${source.fileName}: a route is not pageRoute({...}): ${node.getText(source)}`);
  }
  return jsxText(source, property(source, route, "element"));
}

/**
 * The element each route of a page draws, by route name, as its file writes it: the router holds
 * the element as a React node, and the parity check compares upstream's JSX as written.
 */
export function routeElements(file: string): Map<string, string> {
  const source = parseScript(file);
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      const value = declaration.initializer;
      if (
        value &&
        ts.isSatisfiesExpression(value) &&
        /^AppPage\b/.test(value.type.getText(source)) &&
        ts.isObjectLiteralExpression(value.expression)
      ) {
        const routes = property(source, value.expression, "routes");
        if (!ts.isObjectLiteralExpression(routes)) {
          throw new Error(`${file}: routes is not an object literal`);
        }
        return new Map(
          routes.properties.map((entry) => {
            if (ts.isShorthandPropertyAssignment(entry)) {
              return [entry.name.text, routeElement(source, entry.name)];
            }
            if (ts.isPropertyAssignment(entry)) {
              return [entry.name.getText(source), routeElement(source, entry.initializer)];
            }
            throw new Error(`${file}: routes holds ${entry.getText(source)}`);
          })
        );
      }
    }
  }
  throw new Error(`${file}: no \`const <name> = {...} satisfies AppPage\``);
}

/** The routes of every page of the route map. */
export function forkRoutes(list: readonly Page[] = pages): ForkRoute[] {
  return list.flatMap((page) => {
    const file = routeFile(page.id);
    const elements = routeElements(file);
    return Object.entries(page.routes).map(([name, route]) => {
      const element = elements.get(name);
      if (element === undefined) throw new Error(`${file}: no element for the route ${name}`);
      return { path: route.path, element, page: page.id, server: page.server };
    });
  });
}

/** The route an href opens: the one the router ranks first. */
function resolveHref(routes: readonly ForkRoute[], href: string): ForkRoute | undefined {
  const url = new URL(href, "https://dispatch.invalid");
  const index = firstMatch(
    routes.map((route) => routerPath(route.path)),
    url.pathname
  );
  return index === undefined ? undefined : routes[index];
}

/**
 * Routes this app writes with its own typed parts, by upstream's path: the element this app
 * writes, and upstream's element it stands for, as upstream writes it, both in the form
 * `canonical` gives. A change to upstream's element reports the route.
 */
export const OWN_ELEMENTS: Readonly<Record<string, { own: string; upstream: string }>> = {
  "/answers": {
    own: '< Redirect page = { routes . inbox . home } search = { { show : "done" } } / >',
    upstream: '< Navigate replace to = "/?show=done" / >',
  },
  // The fork writes upstream's address with its own page helper.
  "/replies": {
    own: '< Redirect page = { routes . inbox . home } search = { { type : "reply" } } / >',
    upstream: '< Navigate replace to = "/?type=reply" / >',
  },
  "/delivery": {
    own: "< Redirect page = { routes . inbox . home } / >",
    upstream: '< Navigate replace to = "/" / >',
  },
};

/** A path from the root: upstream writes its last route `*`, and navigation's grammar `/*`. */
const rooted = (path: string) => (path.startsWith("/") ? path : `/${path}`);

const key = (route: RouteEntry) => {
  const path = rooted(route.path);
  const translated = OWN_ELEMENTS[path];
  const element = translated?.own === route.element ? translated.upstream : route.element;
  return `${path} -> ${element}`;
};

/**
 * Upstream routes the fork does not serve, and fork routes upstream has not got. A page upstream's
 * code draws must draw exactly upstream's element, props included; a page this app serves keeps
 * only the path.
 */
export function routeParity(
  upstream: readonly RouteEntry[],
  fork: readonly ForkRoute[]
): { missing: string[]; extra: string[] } {
  const served = new Set(
    fork.filter((route) => route.server === "fork").map((route) => rooted(route.path))
  );
  const forkKeys = new Set(fork.filter((route) => route.server === "upstream").map(key));
  const upstreamKeys = new Set(upstream.map(key));
  const upstreamPaths = new Set(upstream.map((route) => rooted(route.path)));
  return {
    missing: upstream
      .filter((route) => !served.has(rooted(route.path)) && !forkKeys.has(key(route)))
      .map(key),
    extra: fork
      .filter((route) =>
        route.server === "fork"
          ? !upstreamPaths.has(rooted(route.path))
          : !upstreamKeys.has(key(route))
      )
      .map(key),
  };
}

/** The query keys of an href, and its fragment's form: `b-` for a block anchor, else the fragment. */
export function linkForm(href: string): { query: string[]; fragment?: string } {
  const url = new URL(href, "https://dispatch.invalid");
  const fragment = decodeURIComponent(url.hash.slice(1));
  return {
    query: [...new Set(url.searchParams.keys())].sort(),
    fragment: fragment === "" ? undefined : fragment.startsWith("b-") ? "b-" : fragment,
  };
}

/**
 * Each query key and fragment form an href sets on a page this app serves. No page this app serves
 * reads one yet, so each is a link the page would drop.
 */
export function linkFormProblems(fork: readonly ForkRoute[], hrefs: readonly string[]): string[] {
  const problems: string[] = [];
  for (const href of hrefs) {
    const route = resolveHref(fork, href);
    if (route?.server !== "fork") continue;
    const { query, fragment } = linkForm(href);
    for (const name of query) {
      problems.push(`${href}: page ${route.page}, which this app serves, does not read ?${name}=`);
    }
    if (fragment !== undefined) {
      problems.push(
        `${href}: page ${route.page}, which this app serves, does not read #${fragment}`
      );
    }
  }
  return problems;
}

/**
 * Hrefs Dispatch's server writes that @legion/contracts' list does not hold: a search result's,
 * which carries the query and the block it matched (`searchHref` in search.go), a session's live view
 * (sessionanswers.go) and the machine sign-in page a device grant names.
 */
export const SERVER_HREFS: readonly string[] = [
  "/issues/CORE-1/spec?q=ship",
  "/issues/CORE-1/artifacts/notes-md?q=ship#b-ship-it",
  "/projects/CORE/documents/handbook-md?q=ship#b-ship-it",
  "/agents/session-1/live",
  "/credentials/machine",
];
