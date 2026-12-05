import { describe, expect, test } from "bun:test";

import { routePath } from "@/navigation/page-route";
import { addressSearch, readAddress, viewAddress } from "./address";
import type { ListDefinition } from "./definition";
import { SHIRTS, type Shirt } from "./shirts.fixture";

const read = (search: string) =>
  readAddress(SHIRTS, (key) => new URLSearchParams(search).getAll(key));

describe("a list's address", () => {
  test("a bare address names no view, so the page opens its home view", () => {
    expect(read("")).toBeUndefined();
    expect(read("other=1")).toBeUndefined();
  });

  test("a missing or unknown view is the first view, not the home view", () => {
    expect(read("size=m")).toEqual({ ...viewAddress(SHIRTS, "all"), filters: { size: ["m"] } });
    expect(read("view=saved-7")?.view).toBe("all");
    expect(read("view=small")?.view).toBe("small");
  });

  test("an address written reads back the same, an unknown group and order as written", () => {
    const address = { view: "small", filters: { size: ["s", "m"] }, group: "epic", order: "age" };
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(addressSearch(address))) {
      for (const each of [value ?? []].flat()) query.append(key, each);
    }
    expect(read(query.toString())).toEqual(address);
  });

  test("a route that lacks one of the list's own search keys fails the type check", () => {
    type Route<Search extends string> = ListDefinition<
      Shirt,
      undefined,
      Search,
      "all",
      "none"
    >["route"];
    const path = "/shirts";
    const whole: Route<"view" | "size" | "group" | "order"> = routePath({
      path,
      search: ["view", "size", "group", "order"],
    });
    // @ts-expect-error a route with no `group` and no `order` is no list's
    const lacking: Route<"view" | "size"> = routePath({ path, search: ["view", "size"] });
    expect([whole, lacking]).toHaveLength(2);
  });
});
