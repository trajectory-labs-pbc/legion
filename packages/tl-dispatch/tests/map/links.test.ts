import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { pages } from "@/app/routes";
import { DISPATCH_HREF_REFERENCES } from "../upstream";
import {
  forkRoutes,
  linkFormProblems,
  OWN_ELEMENTS,
  routeParity,
  routingProblems,
  SERVER_HREFS,
  upstreamRoutes,
} from "./links";
import { upstreamAppFile, upstreamRouteData } from "./source";

const upstream = upstreamRoutes();
const fork = forkRoutes();
const appText = readFileSync(upstreamAppFile, "utf8");
const routeDataText = readFileSync(upstreamRouteData, "utf8");
const hrefs = [...DISPATCH_HREF_REFERENCES.map((row) => row.href), ...SERVER_HREFS];

/** Upstream's route-data.ts with `entry` added as the last route of its ROUTES. */
function withRoute(entry: string): string {
  const end = routeDataText.indexOf("] as const satisfies");
  if (end === -1) throw new Error("upstream's route-data.ts has no ROUTES list");
  return `${routeDataText.slice(0, end)}${entry},\n${routeDataText.slice(end)}`;
}

/** Upstream's app.tsx with `from` replaced by `to`, which must change it. */
function appWith(from: string, to: string): string {
  const changed = appText.replace(from, to);
  if (changed === appText) throw new Error(`upstream's app.tsx has no ${from}`);
  return changed;
}

/** The route map with the page that serves `path` served by this app. */
function servedHere(path: string) {
  return pages.map((page) =>
    Object.values(page.routes).some((route) => route.path === path)
      ? { ...page, server: "fork" as const }
      : page
  );
}

describe("links", () => {
  test("upstream's app routes only through the ROUTES list the route map reads", () => {
    expect(upstream.length).toBeGreaterThan(20);
    expect(routingProblems()).toEqual([]);
  });

  test("the fork serves each upstream route, drawing upstream's element as written", () => {
    expect(routeParity(upstream, fork)).toEqual({ missing: [], extra: [] });
  });

  test("each page this app serves reads every query key and fragment Dispatch writes to it", () => {
    expect(linkFormProblems(fork, hrefs)).toEqual([]);
  });

  test("names an upstream route the fork does not serve", () => {
    const text = withRoute(
      '{ id: "new-page", paths: ["/new-page"], module: "new-page.tsx", component: "NewPage", load: "lazy" }'
    );
    expect(routeParity(upstreamRoutes(upstreamRouteData, text), fork).missing).toContain(
      "/new-page -> < NewPage / >"
    );
  });

  test("names a route whose element's props upstream changed", () => {
    const [first] = upstream;
    if (!first) throw new Error("no upstream route");
    const changed = [{ ...first, element: first.element.replace("/ >", "changed / >") }];
    expect(changed[0]?.element).not.toBe(first.element);
    expect(routeParity(changed, fork).missing).toEqual([`${first.path} -> ${changed[0]?.element}`]);
  });

  test("names a redirect upstream changed, which this app writes with its own part", () => {
    const changed = upstream.map((route) =>
      route.path === "/replies" ? { ...route, element: "<Navigate to={elsewhere}/>" } : route
    );
    expect(routeParity(changed, fork)).toEqual({
      missing: ["/replies -> <Navigate to={elsewhere}/>"],
      extra: [OWN_ELEMENTS["/replies"]?.upstream].map((element) => `/replies -> ${element}`),
    });
  });

  test("names routing the route map cannot read", () => {
    const extra = `${upstreamAppFile}.extra.tsx`;
    const problemsOf = (file: string, text: string) => routingProblems([{ file, text }]);
    expect(problemsOf(upstreamAppFile, appText)).toEqual([]);
    expect(
      problemsOf(upstreamAppFile, appWith("ROUTES.flatMap(", "OTHER_ROUTES.flatMap("))
    ).toEqual(["app.tsx: DASHBOARD_ROUTES is not drawn from ROUTES, which the route map reads"]);
    expect(
      problemsOf(upstreamAppFile, appWith("useRoutes(DASHBOARD_ROUTES)", "useRoutes(OTHER_ROUTES)"))
    ).toEqual(["app.tsx: routes through useRoutes, which the route map does not read"]);
    expect(problemsOf(extra, "const routes = useRoutes(DASHBOARD_ROUTES);")).toEqual([
      "app.tsx.extra.tsx: routes through useRoutes, which the route map does not read",
    ]);
    expect(
      problemsOf(extra, 'const x = <Routes><Route element={<X />} path="/x" /></Routes>;')
    ).toEqual([
      "app.tsx.extra.tsx: has a <Routes>, and the route map reads only ROUTES",
      "app.tsx.extra.tsx: has a <Route> outside the routes app.tsx draws from ROUTES",
    ]);
    expect(() =>
      upstreamRoutes(
        upstreamRouteData,
        withRoute(
          '{ id: "x", paths: ["/x"], module: "x.tsx", component: "X", load: "lazy", children: [] }'
        )
      )
    ).toThrow("children");
  });

  test("names a query key and a fragment Dispatch writes to a page this app serves", () => {
    const served = forkRoutes(servedHere("/projects/:key/documents/:slug"));
    const problems = linkFormProblems(served, hrefs);
    expect(problems).toContain(
      "/projects/CORE/documents/handbook-md?comment=88888888-8888-4888-8888-888888888888: page document, which this app serves, does not read ?comment="
    );
    expect(problems).toContain(
      "/projects/CORE/documents/handbook-md?q=ship#b-ship-it: page document, which this app serves, does not read #b-"
    );
    expect(linkFormProblems(fork, hrefs)).toEqual([]);
  });
});
