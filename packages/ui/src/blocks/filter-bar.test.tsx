import { describe, expect, test } from "bun:test";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { filterBar } from "#registry/legion/blocks/filter-bar";
import { type Filter, pickerFilter } from "#registry/legion/lib/filters";

// A view of its own, as a page's would be.
interface Address {
  sizes?: readonly string[];
  shop?: string;
}
interface Row {
  size: string;
}
const ROWS: Row[] = [{ size: "s" }, { size: "s" }, { size: "m" }];
const size = pickerFilter<Address, Row, "size">({
  key: "size",
  label: "Size",
  chosen: (address) => address.sizes ?? [],
  withChosen: (address, sizes) => ({ ...address, sizes }),
  keeps: (row, address) =>
    (address.sizes ?? []).length === 0 || !!address.sizes?.includes(row.size),
  counts: (rows, counted) => {
    const counts = new Map<string, number>();
    for (const row of rows.filter(counted)) counts.set(row.size, (counts.get(row.size) ?? 0) + 1);
    return counts;
  },
  vocabulary: () => ["s", "m"],
  valueLabel: (value) => value.toUpperCase(),
});
const shop: Filter<Address> = {
  key: "shop",
  label: "Shop",
  chipValues: (address) => (address.shop === undefined ? [] : [address.shop]),
  cleared: (address) => ({ ...address, shop: undefined }),
};

type Extras = Parameters<typeof filterBar<Address, Row, "size">>[0]["extras"];

function barAt(address: Address, extras: Extras = {}) {
  const written: Address[] = [];
  const bar = filterBar({
    picker: [size],
    chipOnly: [shop],
    address,
    rows: ROWS,
    write: (next) => written.push(next),
    end: <button type="button">Clear filters</button>,
    extras,
  });
  return { bar, written };
}

describe("a view's filter bar", () => {
  test("gives the picker a field per picker filter, with its counted values and what it holds", () => {
    const { bar, written } = barAt({ sizes: ["m"] });
    const [field] = bar.fields;
    expect(bar.fields.map(({ id, label }) => [id, label])).toEqual([["size", "Size"]]);
    expect(field?.values.map(({ value, label, count }) => [value, label, count])).toEqual([
      ["s", "S", 2],
      ["m", "M", 1],
    ]);
    expect(field?.selected).toEqual(["m"]);
    expect(field?.emptyMessage).toBe("No matching size.");
    field?.onChange(["s", "m"]);
    expect(written).toEqual([{ sizes: ["s", "m"] }]);
  });

  test("lets the view add to a field by its key", () => {
    const opened: string[] = [];
    const { bar } = barAt(
      {},
      { size: { emptyMessage: "Loading sizes…", onOpen: () => opened.push("size") } }
    );
    const [field] = bar.fields;
    expect(field?.emptyMessage).toBe("Loading sizes…");
    field?.onOpen?.();
    expect(opened).toEqual(["size"]);
  });

  test("takes additions only for the keys of its picker filters", () => {
    // @ts-expect-error a key no picker filter has, which the type check refuses
    const { bar } = barAt({}, { colour: { emptyMessage: "No colour." } });
    expect(bar.fields.map((field) => field.emptyMessage)).toEqual(["No matching size."]);
  });

  test("draws no chips and no Clear filters while no filter is on", () => {
    const { bar } = barAt({ sizes: [] });
    expect(bar.chips).toBeNull();
    expect(bar.clear).toBeUndefined();
  });

  test("draws the chip-only filters' chips first, then the picker's, then its end", async () => {
    const { bar, written } = barAt({ shop: "North", sizes: ["s"] });
    render(<>{bar.chips}</>);
    expect(
      screen
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label") ?? button.textContent)
    ).toEqual(["Remove the filter Shop is North", "Remove the filter Size is S", "Clear filters"]);
    await userEvent.click(screen.getByRole("button", { name: "Remove the filter Shop is North" }));
    bar.clear?.();
    expect(written).toEqual([{ sizes: ["s"] }, { sizes: [] }]);
  });
});
