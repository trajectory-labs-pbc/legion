import { describe, expect, test } from "bun:test";

import {
  activeFilters,
  type Filter,
  keepsRow,
  pickerFilter,
  pickerValues,
  withoutFilters,
} from "./model";

// A view of its own, so the model is seen to need nothing of the Inbox.
interface Address {
  colours?: readonly string[];
  owner?: readonly string[];
  pinned?: boolean;
}
interface Row {
  colour: string;
  owner: string;
}
const ROWS: Row[] = [
  { colour: "red", owner: "ana" },
  { colour: "red", owner: "bo" },
  { colour: "blue", owner: "ana" },
];
/** The view's own count: the rows `counted` keeps, by the one value `valueIn` reads. */
const countBy =
  (valueIn: (row: Row) => string) =>
  (rows: readonly Row[], counted: (row: Row) => boolean): ReadonlyMap<string, number> => {
    const counts = new Map<string, number>();
    for (const row of rows.filter(counted)) {
      counts.set(valueIn(row), (counts.get(valueIn(row)) ?? 0) + 1);
    }
    return counts;
  };
const holds = (chosen: readonly string[], value: string) =>
  chosen.length === 0 || chosen.includes(value);

const colour = pickerFilter<Address, Row>({
  key: "colour",
  label: "Colour",
  chosen: (address) => address.colours ?? [],
  withChosen: (address, colours) => ({ ...address, colours }),
  keeps: (row, address) => holds(address.colours ?? [], row.colour),
  counts: countBy((row) => row.colour),
  vocabulary: () => ["red", "green", "blue"],
  valueLabel: (value) => value.toUpperCase(),
});
// Its default is a value, as the reader's own list is, and it holds none for everyone, so it
// names its own chip and its own ×.
const owner = pickerFilter<Address, Row>({
  key: "owner",
  label: "Owner",
  chosen: (address) => address.owner ?? ["ana"],
  withChosen: (address, owner) => ({ ...address, owner }),
  cleared: (address) => ({ ...address, owner: undefined }),
  chipValues: (address) => {
    const chosen = address.owner ?? ["ana"];
    if (chosen.length === 1 && chosen[0] === "ana") return [];
    return chosen.length === 0 ? ["Everyone"] : chosen;
  },
  keeps: (row, address) => holds(address.owner ?? ["ana"], row.owner),
  counts: countBy((row) => row.owner),
  vocabulary: (rows) => [...new Set(rows.map((row) => row.owner))],
  valueLabel: (value) => value,
});
const pinned: Filter<Address> = {
  key: "pinned",
  label: "Pinned",
  chipValues: (address) => (address.pinned ? ["Yes"] : []),
  cleared: (address) => ({ ...address, pinned: undefined }),
};
const PICKER = [colour, owner];
const ALL = [pinned, ...PICKER];

describe("a picker filter", () => {
  test("by default its chip names each value it holds, and its × leaves it holding none", () => {
    const address: Address = { colours: ["red", "blue"], pinned: true };
    expect(colour.chipValues(address)).toEqual(["RED", "BLUE"]);
    expect(colour.chipValues({})).toEqual([]);
    expect(colour.cleared(address)).toEqual({ colours: [], pinned: true });
  });

  test("counts each value under the other filters, then lists a held value the vocabulary lacks", () => {
    const counted = pickerValues(PICKER, colour, { colours: ["pink"] }, ROWS).map(
      ({ value, label, count }) => [value, label, count]
    );
    // The owner's default keeps ana's two rows; the colour's own filter does not narrow them.
    expect(counted).toEqual([
      ["red", "RED", 1],
      ["green", "GREEN", 0],
      ["blue", "BLUE", 1],
      ["pink", "PINK", 0],
    ]);
  });

  test("keepsRow holds only while every filter keeps the row", () => {
    expect(ROWS.filter((row) => keepsRow(PICKER, row, { colours: ["red"] }))).toEqual([
      { colour: "red", owner: "ana" },
    ]);
  });
});

describe("the chips", () => {
  const chips = (address: Address) =>
    activeFilters(ALL, address).map(({ key, values }) => `${key}: ${values.join(", ")}`);

  test("show the filters that are on, in their order, with their values' labels", () => {
    expect(chips({})).toEqual([]);
    expect(chips({ pinned: true, colours: ["red", "blue"], owner: [] })).toEqual([
      "pinned: Yes",
      "colour: RED, BLUE",
      "owner: Everyone",
    ]);
  });

  test("a chip's × and Clear filters leave the filters off and the rest of the address", () => {
    const address: Address = { pinned: true, colours: ["red"], owner: ["bo"] };
    const [, colourChip] = activeFilters(ALL, address);
    expect(colourChip?.without).toEqual({ ...address, colours: [] });
    const cleared = withoutFilters(ALL, address);
    expect(chips(cleared)).toEqual([]);
    expect(cleared.owner).toBeUndefined();
  });
});
