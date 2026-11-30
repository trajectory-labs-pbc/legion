// Surface B of the prototype's tour: the priorities, a project's issues, Delivery and Pipeline.
// Each `ready` waits for what only the fork draws: its one-line rows (`data-record-id`), its
// peek (the "Peek" region), its progress words, or its metric cards; a project's List and Board
// are upstream's, under the fork's header.
import { expect, type Page } from "@playwright/test";

import { createIssue, createPriority, createProject, patchIssue } from "../../../dispatch/e2e/api";
import {
  FIXTURE_WINDOW,
  PIPELINE_AT,
  seedMeasuresFixture,
  seedPipelineRows,
} from "../../../dispatch/e2e/delivery-seed";
import { expectHeaderFits } from "./header-fit";
import type { TourStop, TourSurface } from "./tour-stop";

const PROJECT = "ATLAS";
/** Every write goes as the e2e agent, which needs no signed-in page. */
const AGENT = { as: "agent" } as const;

const SPEC =
  "## Why\n\nA machine that took the new build reports it within a minute, so the rollout can " +
  "stop on the first one that did not.\n\n## Done when\n\n- Every machine reports its build.\n" +
  "- A refused build rolls back on its own.\n";

/** The project's issues: a title, a status, a priority (0 is P0), an assignee, and the priority
 *  it advances, by its place in `priorities`. */
const ISSUES: {
  title: string;
  status: string;
  priority: number;
  assignee?: string;
  advances?: 0 | 1;
  spec?: string;
}[] = [
  {
    title: "Report the build each machine runs",
    status: "in_progress",
    priority: 0,
    assignee: "alice",
    advances: 0,
    spec: SPEC,
  },
  {
    title: "Roll back a refused build",
    status: "todo",
    priority: 1,
    assignee: "alice",
    advances: 0,
  },
  {
    title: "Smoke suite for a fresh machine",
    status: "testing",
    priority: 1,
    assignee: "bob",
    advances: 0,
  },
  {
    title: "Stop the rollout on the first failure",
    status: "needs_review",
    priority: 0,
    assignee: "bob",
    advances: 0,
  },
  { title: "Retire the old installer", status: "done", priority: 2, assignee: "alice" },
  { title: "Mirror retries on a slow link", status: "done", priority: 2, assignee: "bob" },
  {
    title: "Read the queue's age from its oldest item",
    status: "in_progress",
    priority: 1,
    assignee: "bob",
    advances: 1,
  },
  { title: "Split the review queue by repository", status: "todo", priority: 2, advances: 1 },
  { title: "Page on a queue older than a day", status: "triage", priority: 0, advances: 1 },
  { title: "Drop the nightly full scan", status: "backlog", priority: 3 },
  { title: "Phone layout for the machine list", status: "backlog", priority: 2, assignee: "alice" },
  { title: "Old dashboard export", status: "icebox", priority: 3 },
  { title: "Lease handover between hosts", status: "retro", priority: 1, assignee: "alice" },
  { title: "Clock skew on the build hosts", status: "done", priority: 1, assignee: "bob" },
  { title: "Name each host in the alert", status: "triage", priority: 2 },
  { title: "Token refresh on a long run", status: "done", priority: 0, assignee: "alice" },
];

/** Waits for the fork's one-line row of the record. */
function rowOf(id: string) {
  return async (page: Page) => {
    await expect(page.locator(`[data-record-id="${id}"]`).first()).toBeVisible();
  };
}

/** Waits for the record's row, then for the peek beside it. */
function peekOf(id: string) {
  return async (page: Page) => {
    await rowOf(id)(page);
    await expect(page.getByRole("region", { name: "Peek" })).toBeVisible();
  };
}

/** Waits for the fork's metric cards. */
async function cards(page: Page): Promise<void> {
  await expect(page.locator('[data-slot="metric-card"]').first()).toBeVisible();
}

async function seed(): Promise<TourStop[]> {
  await createProject({ default_assignee: "alice", key: PROJECT, name: "Atlas" }, AGENT);
  // One after the other: a priority takes the last place of the one order as it is written.
  const fleet = await createPriority(
    {
      description:
        "Every machine runs the current build, or the rollout is not done.\n\n" +
        "It is finished when no machine is left on the old build.",
      owner: "alice",
      title: "Ship the agent to every machine",
    },
    AGENT
  );
  const queue = await createPriority(
    { owner: "bob", title: "Cut the review queue to a day" },
    AGENT
  );
  const priorities = [fleet.id, queue.id];

  const keys: string[] = [];
  for (const issue of ISSUES) {
    const created = await createIssue(
      {
        force: true,
        project: PROJECT,
        title: issue.title,
        priority: issue.priority,
        ...(issue.assignee === undefined ? {} : { assignee: issue.assignee }),
        ...(issue.spec === undefined ? {} : { spec: issue.spec }),
      },
      AGENT
    );
    keys.push(created.key);
  }
  // One write per issue: its status, and the one priority it advances.
  await Promise.all(
    ISSUES.map((issue, index) => {
      const key = keys[index] ?? "";
      const advances = issue.advances === undefined ? undefined : priorities[issue.advances];
      return patchIssue(
        key,
        {
          status: issue.status,
          ...(advances === undefined ? {} : { advances: [advances] }),
        },
        AGENT
      );
    })
  );

  await seedMeasuresFixture();
  await seedPipelineRows();

  const window = new URLSearchParams({ from: FIXTURE_WINDOW.from, to: FIXTURE_WINDOW.to });
  return [
    {
      name: "priorities",
      path: "/priorities",
      ready: async (page) => {
        await rowOf(fleet.id)(page);
        // On a phone the tabs stand in a strip under the header, so the title is never cut.
        await expectHeaderFits(page);
      },
    },
    { name: "priorities-peek", path: `/priorities?item=${fleet.id}`, ready: peekOf(fleet.id) },
    {
      name: "priority",
      path: `/priorities/${fleet.id}`,
      // Upstream's page until it is rebuilt: its work is upstream's Issues table.
      ready: async (page) => {
        await expect(page.getByText(ISSUES[0]?.title ?? "").first()).toBeVisible();
      },
    },
    {
      name: "project",
      path: `/projects/${PROJECT}/issues`,
      ready: async (page) => {
        await expect(page.getByText(/of 16 done/)).toBeVisible();
        // Upstream's Issues table, under the fork's header.
        await expect(page.getByText(ISSUES[0]?.title ?? "").first()).toBeVisible();
        await expectHeaderFits(page);
      },
    },
    {
      name: "project-board",
      path: `/projects/${PROJECT}/issues`,
      ready: async (page) => {
        // The board is kept for the reader once chosen, so `v` is pressed only from the List.
        const board = page.getByRole("region", { name: "Project board" });
        await expect(page.getByText(/of 16 done/)).toBeVisible();
        if (!(await board.isVisible())) await page.keyboard.press("v");
        await expect(board).toBeVisible();
        await expectHeaderFits(page);
      },
    },
    {
      name: "delivery",
      path: `/delivery?${window}`,
      ready: async (page) => {
        await cards(page);
        // On a phone the search, Filter and Display are glyphs and the window its short words.
        await expectHeaderFits(page);
      },
    },
    {
      name: "pipeline",
      path: `/pipeline?${new URLSearchParams({ at: PIPELINE_AT })}`,
      ready: async (page) => {
        await cards(page);
        await expectHeaderFits(page);
      },
    },
  ];
}

export const tour: TourSurface = { name: "projects", seed };
