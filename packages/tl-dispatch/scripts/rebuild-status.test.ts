import { expect, test } from "bun:test";
import { type Facts, render, statusRows } from "./rebuild-status";

const FACTS: Facts = {
  owners: [
    { name: "inbox", served: false },
    { name: "issue", served: false },
    { name: "people", served: false },
    { name: "machine-login", served: true },
    { name: "not-found", served: true },
  ],
  files: [
    { owner: "inbox", lines: 100, replaced: true },
    { owner: "inbox", lines: 400, replaced: false },
    { owner: "issue", lines: 3000, replaced: false },
    { owner: "people", lines: 50, replaced: false },
    { owner: "machine-login", lines: 200, replaced: true },
    { owner: "widgets", lines: 900, replaced: false },
  ],
  regions: new Map([
    ["inbox", { rebuilt: 1, total: 4 }],
    ["machine-login", { rebuilt: 2, total: 2 }],
  ]),
};

test("a page with a parity list or a replaced file is in progress", () => {
  const inbox = statusRows(FACTS).find((row) => row.name === "inbox");
  expect(inbox).toEqual({
    name: "inbox",
    state: "in progress",
    regions: { rebuilt: 1, total: 4 },
    files: 2,
    replacedFiles: 1,
    linesLeft: 400,
  });
});

test("a page the fork serves is rebuilt, with or without upstream files", () => {
  const states = new Map(statusRows(FACTS).map((row) => [row.name, row.state]));
  expect(states.get("machine-login")).toBe("rebuilt");
  expect(states.get("not-found")).toBe("rebuilt");
});

test("rows run from what is started to what is rebuilt, the least code left first", () => {
  expect(statusRows(FACTS).map((row) => row.name)).toEqual([
    "inbox",
    "people",
    "widgets",
    "issue",
    "machine-login",
    "not-found",
  ]);
});

test("the table leads with the share of upstream's view lines replaced", () => {
  expect(render(statusRows(FACTS), FACTS.files)).toBe(
    [
      "Rebuild: 300 of 4,650 upstream view lines replaced (6%)",
      "",
      "Page           State        Regions  Files  Lines left",
      "inbox          in progress  1/4      1/2    400",
      "people         upstream     -        0/1    50",
      "widgets        upstream     -        0/1    900",
      "issue          upstream     -        0/1    3,000",
      "machine-login  rebuilt      2/2      1/1    0",
      "not-found      rebuilt      -        0/0    0",
    ].join("\n")
  );
});
