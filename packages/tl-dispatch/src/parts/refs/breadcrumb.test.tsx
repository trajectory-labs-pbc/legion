import { describe, expect, test } from "bun:test";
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

describe("the record breadcrumbs", () => {
  test("lead back to each record's list, the page itself last and unlinked", () => {
    expect(trail(<AgentBreadcrumb name="planner" />)).toEqual(["Agents -> /agents", "planner"]);
    expect(trail(<PriorityBreadcrumb place={3} />)).toEqual(["Priorities -> /priorities", "#3"]);
    expect(trail(<DocumentBreadcrumb name="Release plan" project="ACME" slug="plan" />)).toEqual([
      "ACME -> /projects/ACME",
      "Documents -> /projects/ACME/documents",
      "Release plan",
    ]);
  });

  test("over the editor, the document's step links back to its read view", () => {
    expect(trail(<DocumentBreadcrumb editing project="ACME" slug="plan" />)).toEqual([
      "ACME -> /projects/ACME",
      "Documents -> /projects/ACME/documents",
      "plan -> /projects/ACME/documents/plan",
      "Editing",
    ]);
  });
});
