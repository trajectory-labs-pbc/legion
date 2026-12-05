import { describe, expect, test } from "bun:test";

import { routePath } from "@/navigation/page-route";
import { defineList } from "./define-list";
import { SHIRTS, type Shirt } from "./shirts.fixture";

const define = defineList<Shirt, undefined>();
const all = { label: "All shirts", filters: {} };

// Each case writes the fixture's list again with one field changed, first as the list allows.
describe("a list's declaration", () => {
  test("a route that lacks one of the list's own search keys fails the type check", () => {
    const path = "/shirts";
    const whole = define({
      ...SHIRTS,
      route: routePath({ path, search: ["view", "size", "group", "order"] }),
    });
    const lacking = define({
      ...SHIRTS,
      // @ts-expect-error a route with no `group` and no `order` is no list's
      route: routePath({ path, search: ["view", "size"] }),
    });
    expect([whole, lacking]).toHaveLength(2);
  });

  test("a filter whose key the route lacks fails the type check", () => {
    const { size } = SHIRTS.filters;
    const routed = define({ ...SHIRTS, filters: { size } });
    const unrouted = define({
      ...SHIRTS,
      filters: {
        size,
        // @ts-expect-error the route has no `colour` key
        colour: size,
      },
    });
    expect([routed, unrouted]).toHaveLength(2);
  });

  test("a view that names a grouping the list lacks fails the type check", () => {
    const grouped = define({ ...SHIRTS, views: { all: { ...all, group: "none" } }, home: "all" });
    const ungrouped = define({
      ...SHIRTS,
      views: {
        all: {
          ...all,
          // @ts-expect-error the list has no `colour` grouping
          group: "colour",
        },
      },
      home: "all",
    });
    expect([grouped, ungrouped]).toHaveLength(2);
  });

  test("a home that is no view fails the type check", () => {
    const home = define({ ...SHIRTS, home: "small" });
    const nowhere = define({
      ...SHIRTS,
      // @ts-expect-error the list has no `medium` view
      home: "medium",
    });
    expect([home, nowhere]).toHaveLength(2);
  });

  test("a row that reads a grouping the list lacks fails the type check", () => {
    const reads = define({
      ...SHIRTS,
      row: (shirt, { grouping }) => ({ title: grouping === "none" ? shirt.id : shirt.size }),
    });
    const misreads = define({
      ...SHIRTS,
      // @ts-expect-error the list has no `colour` grouping
      row: (shirt, { grouping }) => ({ title: grouping === "colour" ? shirt.id : shirt.size }),
    });
    expect([reads, misreads]).toHaveLength(2);
  });
});
