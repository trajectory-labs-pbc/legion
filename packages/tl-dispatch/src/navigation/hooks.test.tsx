import { afterEach, describe, expect, test } from "bun:test";
import { useNavigationType } from "react-router-dom";
import { MemoryNavigationProvider } from "../../tests/navigation";
import { render, settle } from "../../tests/react";
import {
  useAddress,
  usePageNavigate,
  usePageParams,
  usePageSearch,
  usePageSearchAll,
} from "./hooks";
import { type PageRoute, pageRoute } from "./page-route";
import { PageRoutes, RouteProvider, useCurrentRoute } from "./route-tree";

const machine = pageRoute({ path: "/machines/:machine", element: null, search: ["tab"] });

// The tree of a small app: navigation's tests name none of the app's pages.
type TestPage = { id: string; routes: Record<string, PageRoute<string, string, unknown>> };
const pages: TestPage[] = [
  { id: "machines", routes: { machine } },
  { id: "issue", routes: { issue: pageRoute({ path: "/issues/:key/*", element: null }) } },
  { id: "not-found", routes: { any: pageRoute({ path: "/*", element: "nothing here" }) } },
];

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
});

function probe<T>(path: string, read: () => T): { value: () => T | Error } {
  let value: T | Error = new Error("not rendered");
  function Probe() {
    try {
      value = read();
    } catch (error) {
      value = error instanceof Error ? error : new Error(String(error));
    }
    return null;
  }
  mounted.push(
    render(
      <MemoryNavigationProvider path={path}>
        <RouteProvider pages={pages}>
          <Probe />
        </RouteProvider>
      </MemoryNavigationProvider>
    )
  );
  return { value: () => value };
}

describe("the page hooks", () => {
  test("usePageParams reads the page's params; off the page it throws", () => {
    expect(probe("/machines/box%201", () => usePageParams(machine)).value()).toEqual({
      machine: "box 1",
    });
    expect(String(probe("/agents", () => usePageParams(machine)).value())).toContain(
      "not on /machines/:machine"
    );
  });

  test("usePageSearch reads only the keys the page declares", () => {
    expect(probe("/machines/m?tab=logs&other=1", () => usePageSearch(machine)).value()).toEqual({
      tab: "logs",
    });
  });

  test("usePageSearchAll reads every value of a key, in the address's order", () => {
    const all = probe("/machines/m?tab=b&other=1&tab=a", () => usePageSearchAll(machine)).value();
    if (all instanceof Error) throw all;
    expect(all("tab")).toEqual(["b", "a"]);
    const none = probe("/machines/m", () => usePageSearchAll(machine)).value();
    if (none instanceof Error) throw none;
    expect(none("tab")).toEqual([]);
    expect(String(probe("/agents", () => usePageSearchAll(machine)).value())).toContain(
      "not on /machines/:machine"
    );
  });

  test("usePageNavigate writes a list's key once for each value", () => {
    let go: ReturnType<typeof usePageNavigate> = () => {};
    const address = probe("/", () => {
      go = usePageNavigate();
      return useAddress();
    });
    settle(() => go(machine, { params: { machine: "m" }, search: { tab: ["b", "a"] } }));
    expect(address.value()).toEqual({ pathname: "/machines/m", search: "?tab=b&tab=a" });
  });

  test("usePageNavigate moves to the typed address", () => {
    let go: ReturnType<typeof usePageNavigate> = () => {};
    const address = probe("/", () => {
      go = usePageNavigate();
      return useAddress();
    });
    settle(() => go(machine, { params: { machine: "m" }, search: { tab: "logs" } }));
    expect(address.value()).toEqual({ pathname: "/machines/m", search: "?tab=logs" });
  });

  test("PageRoutes draws the route's element", () => {
    const view = render(
      <MemoryNavigationProvider path="/nowhere">
        <RouteProvider pages={pages}>
          <PageRoutes />
        </RouteProvider>
      </MemoryNavigationProvider>
    );
    mounted.push(view);
    expect(view.container.textContent).toBe("nothing here");
  });

  test("usePageNavigate replaces the address when asked, and pushes otherwise", () => {
    let go: ReturnType<typeof usePageNavigate> = () => {};
    const kind = probe("/", () => {
      go = usePageNavigate();
      return useNavigationType();
    });
    settle(() => go(machine, { params: { machine: "m" }, replace: true }));
    expect(String(kind.value())).toBe("REPLACE");
    settle(() => go(machine, { params: { machine: "n" } }));
    expect(String(kind.value())).toBe("PUSH");
  });

  test("usePageSearch off the page throws", () => {
    expect(String(probe("/agents?tab=logs", () => usePageSearch(machine)).value())).toContain(
      "not on /machines/:machine"
    );
  });

  test("useCurrentRoute names the route and its params, and follows a move", () => {
    let go: ReturnType<typeof usePageNavigate> = () => {};
    const current = probe("/issues/AB-1/plan", () => {
      go = usePageNavigate();
      const found = useCurrentRoute<unknown, TestPage>();
      return `${found?.page.id}.${found?.route.path} ${JSON.stringify(found?.params)}`;
    });
    expect(current.value()).toBe('issue./issues/:key/* {"key":"AB-1","*":"plan"}');
    settle(() => go(machine, { params: { machine: "m" } }));
    expect(current.value()).toBe('machines./machines/:machine {"machine":"m"}');
  });

  test("useCurrentRoute outside the RouteProvider throws", () => {
    let value: unknown;
    function Probe() {
      try {
        value = useCurrentRoute();
      } catch (error) {
        value = error;
      }
      return null;
    }
    mounted.push(
      render(
        <MemoryNavigationProvider path="/issues/AB-1">
          <Probe />
        </MemoryNavigationProvider>
      )
    );
    expect(String(value)).toContain("outside the app's RouteProvider");
  });
});
