import { describe, expect, test } from "bun:test";

import { pageHref, pageRoute } from "./page-route";

const machine = pageRoute({ path: "/machines/:machine", element: null, search: ["tab", "q"] });
const issue = pageRoute({ path: "/issues/:key/*", element: null });
const home = pageRoute({ path: "/", element: null });

describe("pageHref", () => {
  test("fills each param, encoded, and the search keys in the route's order", () => {
    expect(pageHref(machine, { machine: "box one" })).toBe("/machines/box%20one");
    expect(pageHref(machine, { machine: "m" }, { q: "a&b", tab: "logs" })).toBe(
      "/machines/m?tab=logs&q=a%26b"
    );
    expect(pageHref(machine, { machine: "m" }, { tab: undefined })).toBe("/machines/m");
  });

  test("writes a list's key once for each value, in the list's order", () => {
    expect(pageHref(machine, { machine: "m" }, { tab: ["b", "a"], q: "x" })).toBe(
      "/machines/m?tab=b&tab=a&q=x"
    );
    expect(pageHref(machine, { machine: "m" }, { tab: [] })).toBe("/machines/m");
  });

  test("keeps the rest under a splat, and drops the slash when there is none", () => {
    expect(pageHref(issue, { key: "AB-1" })).toBe("/issues/AB-1");
    expect(pageHref(issue, { key: "AB-1", "*": "plan/step 2" })).toBe("/issues/AB-1/plan/step%202");
    expect(pageHref(home, {})).toBe("/");
    // A path that binds no param takes none.
    expect(pageHref(home)).toBe("/");
  });

  test("control: a missing param throws instead of writing a broken address", () => {
    const params: { machine: string } = JSON.parse('{"machine":""}');
    expect(() => pageHref(machine, params)).toThrow('/machines/:machine needs its "machine" param');
  });

  test("is typed from the route: a missing param or an unknown search key fails tsc", () => {
    // @ts-expect-error the route binds :machine
    expect(() => pageHref(machine, {})).toThrow();
    // @ts-expect-error the route reads no "sort" key
    expect(pageHref(machine, { machine: "m" }, { sort: "new" })).toBe("/machines/m");
  });
});
