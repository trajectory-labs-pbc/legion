import { describe, expect, test } from "bun:test";
import { RecordTitleOutContext } from "@legion/ui/lib/record-frame";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { RouteProvider } from "@/navigation/route-tree";

import { mount } from "../../../tests/mount";
import { MemoryNavigationProvider } from "../../../tests/navigation";
import { AgentBreadcrumb, DocumentBreadcrumb, PriorityBreadcrumb } from "./breadcrumb";

/** Each step of the drawn trail: its words, and its address when it is a link. */
function trail(element: ReactNode) {
  const { container } = mount(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryNavigationProvider path="/">
        <RouteProvider pages={[]}>{element}</RouteProvider>
      </MemoryNavigationProvider>
    </QueryClientProvider>
  );
  return [...container.querySelectorAll("[data-slot=breadcrumb-item]")].map((item) => {
    const link = item.querySelector("a");
    return link === null ? item.textContent : `${item.textContent} -> ${link.getAttribute("href")}`;
  });
}

/** The trail while the record's title shows in its scroller. */
function titleShown(element: ReactNode) {
  return trail(<RecordTitleOutContext value={false}>{element}</RecordTitleOutContext>);
}

describe("the record breadcrumbs", () => {
  test("while the title shows, end at each record's list, every step a link, with no step for the record", () => {
    expect(titleShown(<PriorityBreadcrumb name="Faster builds" />)).toEqual([
      "Priorities -> /priorities",
    ]);
    expect(
      titleShown(<DocumentBreadcrumb name="Release plan" project="ACME" slug="plan" />)
    ).toEqual(["ACME -> /projects/ACME", "Documents -> /projects/ACME/documents"]);
  });

  test("once the title is out of view, the record's name is the last step, with no link", () => {
    expect(trail(<AgentBreadcrumb name="Planner" />)).toEqual(["Agents -> /agents", "Planner"]);
    expect(trail(<PriorityBreadcrumb name="Faster builds" />)).toEqual([
      "Priorities -> /priorities",
      "Faster builds",
    ]);
    expect(trail(<DocumentBreadcrumb name="Release plan" project="ACME" slug="plan" />)).toEqual([
      "ACME -> /projects/ACME",
      "Documents -> /projects/ACME/documents",
      "Release plan",
    ]);
    // Before the record loads there is no name to show.
    expect(trail(<AgentBreadcrumb />)).toEqual(["Agents -> /agents"]);
  });

  test("a chat has no title in its body, so the agent's step shows whatever the context says", () => {
    expect(titleShown(<AgentBreadcrumb name="Planner" />)).toEqual([
      "Agents -> /agents",
      "Planner",
    ]);
  });

  test("over the editor, the document's step links back to its read view", () => {
    expect(
      trail(<DocumentBreadcrumb editing name="Release plan" project="ACME" slug="plan" />)
    ).toEqual([
      "ACME -> /projects/ACME",
      "Documents -> /projects/ACME/documents",
      "Release plan -> /projects/ACME/documents/plan",
      "Editing",
    ]);
  });
});
