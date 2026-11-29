import { afterEach, describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { routes } from "@/navigation/routes";
import type { IssueSummary } from "@/upstream/contract";
import { KeymapProvider } from "@/upstream/shell";
import { renderApp } from "../../../tests/app";
import { GlobalCommands } from "../../../tests/global-shell";
import { answerReads, json, waitFor } from "../../../tests/network";
import { signedInClient } from "../../../tests/writes";
import { ProjectIssuesPage } from "./page";

const issue = (key: string, status: string, title: string): IssueSummary => ({
  advances: null,
  advances_revision: 0,
  assignee: null,
  blocked_by: null,
  claim: null,
  closed_at: null,
  components: { ids: null, inherited_from: null, mode: "none", reason: null, unknown: null },
  created_at: "2026-11-01T10:00:00Z",
  created_by: null,
  key,
  labels: null,
  last_seq: 1,
  open_asks: 0,
  parent: null,
  primary_artifact_id: `${key}-spec`,
  priority: null,
  progress: { children: null, tasks: null },
  rank: key,
  repo: null,
  resolved_repo: null,
  route: null,
  route_holder: null,
  route_status: null,
  route_status_reason: null,
  status,
  title,
  updated_at: "2026-11-02T10:00:00Z",
});
const ISSUES = [issue("CORE-1", "triage", "Sort the backlog"), issue("CORE-2", "todo", "Ship it")];

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
});

async function draw(fired: string[]) {
  answerReads(["/api/v1/issues"], () => json(ISSUES));
  answerReads(["/api/v1/projects"], () => json([{ key: "CORE", name: "Core" }]));
  answerReads(["/api/v1/projects/CORE/architecture-sources"], () => json([]));
  const client = signedInClient();
  mounted.push(
    renderApp(
      <KeymapProvider>
        <GlobalCommands fired={fired} />
        <ProjectIssuesPage page={routes.project.issues} />
      </KeymapProvider>,
      { path: "/projects/CORE/issues", client }
    )
  );
  await screen.findByText("Ship it");
  await waitFor(() => client.isFetching() === 0);
}

describe("the project's issues", () => {
  test("the header says how much is done, with a bar beside the words from 768 px only", async () => {
    await draw([]);
    const words = screen.getByText("0 of 2 done");
    const bar = screen.getByRole("progressbar", { name: "0 of 2 done" });
    expect(bar.className.split(" ")).toContain("max-md:hidden");
    expect(words.className.split(" ")).not.toContain("max-md:hidden");
    expect(bar.parentElement?.className.split(" ")).toContain("shrink-0");
  });

  test("LR7 only Triage, where a new issue starts, has a + that opens the new-issue dialog", async () => {
    const fired: string[] = [];
    await draw(fired);
    const headers = [...document.querySelectorAll("[data-slot=group-header]")];
    const plus = headers.map((header) => header.querySelector("button[aria-label='New issue']"));
    expect(headers.map((header) => header.textContent?.includes("Triage"))).toEqual([true, false]);
    expect(plus.map((button) => button !== null)).toEqual([true, false]);
    if (plus[0] instanceof HTMLButtonElement) await userEvent.click(plus[0]);
    expect(fired).toEqual(["global.create"]);
    // The + creates; it does not fold its group.
    expect(screen.getByText("Sort the backlog")).toBeDefined();
  });
});
