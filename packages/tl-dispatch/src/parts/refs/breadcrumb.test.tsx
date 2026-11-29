import { describe, expect, test } from "bun:test";
import { RecordTitleOutContext } from "@legion/ui/lib/record-frame";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { RouteProvider } from "@/navigation/route-tree";

import { mount } from "../../../tests/mount";
import { MemoryNavigationProvider } from "../../../tests/navigation";
import { AgentBreadcrumb, DocumentBreadcrumb, PriorityBreadcrumb } from "./breadcrumb";

/** The drawn trail, as a page draws it. */
function trailOf(element: ReactNode): HTMLElement {
  return mount(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryNavigationProvider path="/">
        <RouteProvider pages={[]}>{element}</RouteProvider>
      </MemoryNavigationProvider>
    </QueryClientProvider>
  ).container;
}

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

/** The words of the steps a phone's bar shows: an item or a separator marked `max-md:hidden`
 *  is not drawn there. */
function onPhone(element: ReactNode) {
  const container = trailOf(<RecordTitleOutContext value={false}>{element}</RecordTitleOutContext>);
  const shown = (node: Element) => !node.className.split(" ").includes("max-md:hidden");
  return [...container.querySelectorAll("[data-slot=breadcrumb-item]")]
    .filter(shown)
    .map((item) => item.textContent);
}

describe("the record breadcrumbs", () => {
  test("a document's trail keeps its nearest link on a phone, so it is not cut beside the bar's buttons", () => {
    const element = <DocumentBreadcrumb name="Release plan" project="ACME" slug="plan" />;
    expect(onPhone(element)).toEqual(["Documents"]);
    const separators = trailOf(
      <RecordTitleOutContext value={false}>{element}</RecordTitleOutContext>
    ).querySelectorAll("[data-slot=breadcrumb-separator]");
    for (const separator of separators) expect(separator.className).toContain("max-md:hidden");
    expect(
      onPhone(<DocumentBreadcrumb editing name="Release plan" project="ACME" slug="plan" />)
    ).toEqual(["Release plan", "Editing"]);
    // The other trails are short, and keep every step.
    expect(onPhone(<PriorityBreadcrumb name="Faster builds" />)).toEqual(["Priorities"]);
  });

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

  test("on a phone the chat's way back is a chevron still named Agents, with no separator", () => {
    const { container } = mount(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryNavigationProvider path="/">
          <RouteProvider pages={[]}>
            <AgentBreadcrumb name="Planner" />
          </RouteProvider>
        </MemoryNavigationProvider>
      </QueryClientProvider>
    );
    const back = container.querySelector("a") as HTMLAnchorElement;
    expect(back.querySelector("svg")?.getAttribute("class")).toContain("md:hidden");
    expect(back.querySelector("span")?.className).toBe("max-md:sr-only");
    expect(back.textContent).toBe("Agents");
    const separator = container.querySelector("[data-slot=breadcrumb-separator]");
    expect(separator?.className.split(" ")).toContain("max-md:hidden");
    // A record page keeps its words and separators at every width.
    const record = trailOf(<PriorityBreadcrumb name="Faster builds" />);
    expect(record.querySelector("a svg")).toBeNull();
    expect(record.querySelector("[data-slot=breadcrumb-separator]")?.className).not.toContain(
      "max-md:hidden"
    );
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
