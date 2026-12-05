import { describe, expect, test } from "bun:test";

import {
  addressSearch,
  readAddress,
  resolve,
  unknownValues,
  viewAddress,
  withViewFilters,
} from "./address";
import type { ListAddress } from "./definition";
import { SHIRTS } from "./shirts.fixture";

const read = (search: string) =>
  readAddress(SHIRTS, (key) => new URLSearchParams(search).getAll(key));

const sizes = (...sizes: string[]) => new Map([["size", sizes] as const]);

describe("a list's address", () => {
  test("a bare address names no view, so the page opens its home view", () => {
    expect(read("")).toBeUndefined();
    expect(read("other=1")).toBeUndefined();
  });

  test("a missing view is the first view, not the home view", () => {
    expect(read("size=m")).toEqual({ ...viewAddress(SHIRTS, "all"), filters: sizes("m") });
    expect(read("view=small")?.view).toBe("small");
  });

  test("an unknown view is kept and named, and draws as the first view", () => {
    const address = read("view=saved-7&size=m");
    if (address === undefined) throw new Error("no address");
    expect(address.view).toBe("saved-7");
    const { view } = resolve(SHIRTS, address);
    expect(view).toBe("all");
    expect(unknownValues(SHIRTS, address, undefined)).toEqual(['view "saved-7"']);
    expect(withViewFilters(SHIRTS, view, address)).toEqual({ ...address, filters: sizes() });
  });

  test("an address written reads back the same, an unknown group and order as written", () => {
    const address: ListAddress<"size"> = {
      view: "small",
      filters: sizes("s", "m"),
      group: "epic",
      order: "age",
    };
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(addressSearch(address))) {
      for (const each of [value ?? []].flat()) query.append(key, each);
    }
    expect(read(query.toString())).toEqual(address);
  });
});
