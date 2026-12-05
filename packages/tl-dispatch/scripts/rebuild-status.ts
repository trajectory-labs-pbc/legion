// Prints where the rebuild stands: how much of upstream's views each page still shows.
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { pages } from "@/app/routes";
import { replacedViews } from "@/views";
import { effectiveOwners, importGraph, owners } from "../tests/map/coverage";
import { featureViews } from "../tests/map/source";
import { UPSTREAM_WEB } from "../tests/source";
import { readLists } from "./check-parity";

export type State = "in progress" | "upstream" | "rebuilt";

export interface ViewFile {
  owner: string;
  lines: number;
  replaced: boolean;
}

export interface Regions {
  rebuilt: number;
  total: number;
}

export interface Facts {
  /** Every row to show, in the order of the route map, with whether the fork serves it. */
  owners: readonly { name: string; served: boolean }[];
  files: readonly ViewFile[];
  regions: ReadonlyMap<string, Regions>;
}

export interface Row {
  name: string;
  state: State;
  regions: Regions | undefined;
  files: number;
  replacedFiles: number;
  linesLeft: number;
}

const STATE_ORDER: readonly State[] = ["in progress", "upstream", "rebuilt"];

function rowOf(name: string, served: boolean, facts: Facts): Row {
  const files = facts.files.filter((file) => file.owner === name);
  const replaced = files.filter((file) => file.replaced);
  const regions = facts.regions.get(name);
  const done = served || (files.length > 0 && replaced.length === files.length);
  const started = regions !== undefined || replaced.length > 0;
  return {
    name,
    state: done ? "rebuilt" : started ? "in progress" : "upstream",
    regions,
    files: files.length,
    replacedFiles: replaced.length,
    linesLeft: files.reduce((sum, file) => sum + (file.replaced ? 0 : file.lines), 0),
  };
}

/** One row for each owner: what is started first, then the least upstream code left. */
export function statusRows(facts: Facts): Row[] {
  const listed = new Set(facts.owners.map((owner) => owner.name));
  const unlisted = [...new Set(facts.files.map((file) => file.owner))]
    .filter((name) => !listed.has(name))
    .map((name) => ({ name, served: false }));
  return [...facts.owners, ...unlisted]
    .map((owner) => rowOf(owner.name, owner.served, facts))
    .sort(
      (a, b) =>
        STATE_ORDER.indexOf(a.state) - STATE_ORDER.indexOf(b.state) || a.linesLeft - b.linesLeft
    );
}

const count = (value: number) => value.toLocaleString("en-US");

export function render(rows: readonly Row[], files: readonly ViewFile[]): string {
  const total = files.reduce((sum, file) => sum + file.lines, 0);
  const left = rows.reduce((sum, row) => sum + row.linesLeft, 0);
  const share = total === 0 ? 0 : Math.round(((total - left) / total) * 100);
  const table = [
    ["Page", "State", "Regions", "Files", "Lines left"],
    ...rows.map((row) => [
      row.name,
      row.state,
      row.regions === undefined ? "-" : `${row.regions.rebuilt}/${row.regions.total}`,
      `${row.replacedFiles}/${row.files}`,
      count(row.linesLeft),
    ]),
  ];
  const widths = table[0]?.map((_, column) =>
    Math.max(...table.map((cells) => cells[column]?.length ?? 0))
  );
  const lines = table.map((cells) =>
    cells
      .map((cell, column) => cell.padEnd(widths?.[column] ?? 0))
      .join("  ")
      .trimEnd()
  );
  return [
    `Rebuild: ${count(total - left)} of ${count(total)} upstream view lines replaced (${share}%)`,
    "",
    ...lines,
  ].join("\n");
}

/** The row an upstream view file counts under: its page, the shell, or one row for each kind. */
function rowName(owner: string | undefined): string {
  if (owner === undefined) return "unowned";
  if (owner.startsWith("page:")) return owner.slice("page:".length);
  if (owner.startsWith("widget:")) return "widgets";
  if (owner.startsWith("shared:")) return "shared";
  return owner;
}

function readFacts(): Facts {
  const views = featureViews();
  // A view several pages draw counts under the page whose route file names its folder.
  const lists = owners().filter((entry) => entry.name !== "shared:pages");
  const { owner, matched } = effectiveOwners(views, lists, importGraph());
  const home = (file: string) => matched.get(file)?.owners[0] ?? owner.get(file);
  const replaced = new Set(replacedViews);
  return {
    owners: [
      ...pages.map((page) => ({ name: page.id, served: page.server === "fork" })),
      { name: "shell", served: false },
    ],
    files: views.map((file) => ({
      owner: rowName(home(file)),
      lines: readFileSync(join(UPSTREAM_WEB, file), "utf8").split("\n").length,
      replaced: replaced.has(file),
    })),
    regions: new Map(
      readLists().lists.map((list) => {
        const rebuilt = [...list.regions.values()].filter(Boolean).length;
        return [basename(list.list, ".md"), { rebuilt, total: list.regions.size }];
      })
    ),
  };
}

if (import.meta.main) {
  const facts = readFacts();
  console.log(render(statusRows(facts), facts.files));
}
