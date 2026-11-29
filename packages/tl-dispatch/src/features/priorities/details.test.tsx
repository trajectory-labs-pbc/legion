import { describe, expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen } from "@testing-library/react";

import type { PriorityRow } from "@/data/priority";
import { RouteProvider } from "@/navigation/route-tree";

import { mount } from "../../../tests/mount";
import { MemoryNavigationProvider } from "../../../tests/navigation";
import { setWidth } from "../../../tests/viewport";
import { PriorityProperties } from "./details";

const ROW: PriorityRow = {
  description: "",
  id: "priority-1",
  made_at: "2026-11-20T10:00:00Z",
  made_by: { kind: "user", id: "owner@example.com" },
  owner: "owner@example.com",
  rank: "a",
  state: "live",
  title: "Ship the importer",
  work: {
    by_status: { in_progress: 3, todo: 1 },
    claimed: 0,
    closed_last_7_days: 2,
    newest_event_at: null,
    open_asks: 0,
  },
};

function draw() {
  mount(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryNavigationProvider path="/">
        <RouteProvider pages={[]}>
          <PriorityProperties place={1} row={ROW} />
        </RouteProvider>
      </MemoryNavigationProvider>
    </QueryClientProvider>
  );
}

const labels = () => screen.getAllByRole("term").map((term) => term.textContent);

describe("a priority's properties", () => {
  test("from 768 px each count is a property of its own", () => {
    draw();
    expect(labels()).toEqual([
      "Owner",
      "Place",
      "Active",
      "Triage, todo",
      "Backlog, icebox",
      "Closed, 7 days",
    ]);
    expect(screen.queryByText(/closed in 7 days/)).toBeNull();
  });

  test("below 768 px the counts fold into one caption line under the chips", () => {
    setWidth(390);
    draw();
    expect(labels()).toEqual(["Owner", "Place"]);
    const line = screen.getByText(
      "3 active · 1 triage, todo · 0 backlog, icebox · 2 closed in 7 days"
    );
    expect(line.tagName).toBe("P");
    const panel = screen.getByRole("region", { name: "Properties" });
    expect(panel.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
