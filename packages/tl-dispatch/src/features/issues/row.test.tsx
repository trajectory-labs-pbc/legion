import { afterEach, describe, expect, test } from "bun:test";
import { screen, within } from "@testing-library/react";

import { renderApp } from "../../../tests/app";
import { issueRow } from "../../../tests/issues";
import type { IssuesGrouping } from "./groups";
import { ISSUES } from "./list";

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
});

const NOW = Date.parse("2026-12-02T12:00:00Z");
const at = "2026-12-02T11:00:00Z";
const projectName = (key: string) => (key === "CORE" ? "Core" : key);

const context = { me: "", pinned: undefined, projects: undefined, projectName };

function mountRow(issue: ReturnType<typeof issueRow>, grouping: IssuesGrouping) {
  const view = renderApp(<ISSUES.RowView row={issue} scope={{ context, grouping, now: NOW }} />);
  mounted.push(view);
  return screen.getByRole("link");
}

describe("an issue's row", () => {
  test("LR2 priority, key, status and title, then labels, project, holder and age", () => {
    const link = mountRow(
      issueRow({
        key: "CORE-12",
        title: "Fix the sign-in",
        status: "in_progress",
        priority: 1,
        labels: ["bug", "ui"],
        assignee: "ada",
      }),
      "status"
    );
    const order = [
      ...link.querySelectorAll('[role="img"], [data-slot="badge"], [data-slot="time"], span'),
    ]
      // A part's own parts are read with it.
      .filter((part) => part.parentElement?.closest('[role="img"], [data-slot="time"]') === null)
      .map(
        (part) =>
          part.getAttribute("aria-label") ??
          part.getAttribute("datetime") ??
          (part.children.length === 0 ? part.textContent : null)
      )
      .filter((text) => text !== null && text !== "");
    expect(order).toEqual([
      "Priority: P1",
      "CORE-12",
      "Status: In progress",
      "Fix the sign-in",
      "bug",
      "+1",
      "1 more label",
      "Core",
      "Assigned to ada",
      "2026-12-02T11:00:00.000Z",
    ]);
    expect(link.getAttribute("href")).toBe("/issues/CORE-12");
  });

  test("R3 the avatar is the claim by any actor, named as upstream names it, else the assignee", () => {
    const claims = [
      [{ kind: "session", id: "0123456789", origin: { session_title: "Builder" } }, "Builder"],
      [{ kind: "session", id: "0123456789" }, "session:01234567…"],
      [{ kind: "user", id: "bo" }, "bo"],
      [{ kind: "system", id: "scheduler" }, "scheduler"],
    ] as const;
    for (const [actor, name] of claims) {
      const link = mountRow(
        issueRow({ key: "CORE-1", assignee: "ada", claim: { actor, at } }),
        "status"
      );
      const avatar = within(link).getByRole("img", { name: `Claimed by ${name}` });
      expect(avatar.getAttribute("data-holder")).toBe(actor.kind);
      mounted.splice(0)[0]?.unmount();
    }
    mountRow(issueRow({ key: "CORE-3", assignee: "ada" }), "status");
    expect(screen.getByRole("img", { name: "Assigned to ada" })).toBeDefined();
  });

  test("FR4 a row draws its first label, then how many more", () => {
    const link = mountRow(issueRow({ key: "CORE-8", labels: ["bug", "ui", "auth"] }), "status");
    expect(within(link).getByText("bug")).toBeDefined();
    expect(within(link).queryByText("ui")).toBeNull();
    const count = within(link).getByText("+2");
    // The count is heard by its number, and names no hidden label.
    expect(count.getAttribute("aria-hidden")).toBe("true");
    expect(count.parentElement?.textContent).toBe("+22 more labels");
    expect([count, count.parentElement].map((part) => part?.hasAttribute("title"))).toEqual([
      false,
      false,
    ]);
    expect(link.textContent).not.toContain("auth");
    mounted.splice(0)[0]?.unmount();
    const one = mountRow(issueRow({ key: "CORE-9", labels: ["bug"] }), "status");
    expect(within(one).queryByText(/^\+/)).toBeNull();
  });

  test("VA2 an issue with no holder keeps the avatar's place, empty, and no priority draws the dashes", () => {
    const link = mountRow(issueRow({ key: "CORE-4" }), "status");
    expect(within(link).queryByRole("img", { name: /Claimed|Assigned/ })).toBeNull();
    expect(link.querySelector('[aria-hidden="true"].size-6')).not.toBeNull();
    expect(within(link).getByRole("img", { name: "No priority" }).getAttribute("data-level")).toBe(
      "0"
    );
  });

  test("LR7 a row hides the field its group shows", () => {
    const issue = issueRow({ key: "CORE-5", priority: 2, assignee: "ada" });
    const project = mountRow(issue, "project");
    expect(within(project).queryByText("Core")).toBeNull();
    mounted.splice(0)[0]?.unmount();
    const priority = mountRow(issue, "priority");
    expect(within(priority).queryByRole("img", { name: "Priority: P2" })).toBeNull();
    mounted.splice(0)[0]?.unmount();
    const assignee = mountRow(issue, "assignee");
    expect(within(assignee).queryByRole("img", { name: "Assigned to ada" })).toBeNull();
    mounted.splice(0)[0]?.unmount();
    // Another's claim is not the assignee, so it stays.
    const claimed = mountRow(
      issueRow({
        key: "CORE-6",
        assignee: "ada",
        claim: { actor: { kind: "user", id: "bo" }, at },
      }),
      "assignee"
    );
    expect(within(claimed).getByRole("img", { name: "Claimed by bo" })).toBeDefined();
  });

  test("LR1 a row is one line", () => {
    const link = mountRow(issueRow({ key: "CORE-7" }), "status");
    expect(link.closest('[data-slot="list-row"]')?.className).toContain("h-list-row-1");
  });
});
