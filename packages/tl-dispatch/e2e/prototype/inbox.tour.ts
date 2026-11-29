// The Inbox's tour: the Inbox with each kind of row, the same Inbox with a row's reading pane
// open, and Answered by you. Seeded on the local stack, where the tour's page is signed in as
// alice (upstream's e2e/test.ts): the agent writes `as: "agent"`, and what only the person can
// write (a thread's root, a read mark, a snooze, an answer) goes `as: "user"`, alice's dev
// sign-in, since `seed()` has no page whose cookies `asPerson` could carry.
import { randomBytes } from "node:crypto";

import type { AskOption } from "@legion/contracts";
import {
  answerAsk,
  createAsk,
  createComment,
  createIssue,
  createProject,
  markThreadRead,
  snoozeAsk,
} from "../../../dispatch/e2e/api";
import { setPendingCredentialRequests } from "../../../dispatch/e2e/fake-broker-helpers";
import { usesFakeBroker } from "../../../dispatch/e2e/harness-broker";
import { expect, type Page, runName } from "../test";
import { expectHeaderFits } from "./header-fit";
import type { TourStop, TourSurface } from "./tour-stop";

const PERSON = "alice";
const AGENT = { as: "agent" } as const;
const AS_PERSON = { as: "user", login: PERSON } as const;

const ASK_SHAPES = {
  withOptions: {
    options: [
      { description: "Release today from main.", label: "Ship" },
      { description: "Wait for the retry fix.", label: "Hold" },
    ],
  },
  oneChoice: { options: [{ label: "Staging" }, { label: "Production" }, { label: "Both" }] },
  severalChoices: {
    multiple: true,
    options: [{ label: "Linux" }, { label: "macOS" }, { label: "Windows" }],
  },
  noOptions: {},
} satisfies Record<string, { multiple?: boolean; options?: AskOption[] }>;

type AskKind = keyof typeof ASK_SHAPES;

/** The question the open-pane stop clicks, the newest ask, so it heads the list. */
const OPENED = "Which release path for the billing service?";
const ANSWERED = "Should the importer retry on a timeout?";

/** An issue of `project` and one open ask of `kind` on it; the ask's id. */
async function ask(project: string, kind: AskKind, question: string): Promise<string> {
  const issue = await createIssue({ force: true, project, title: `${runName} ${question}` }, AGENT);
  const created = await createAsk(
    issue.key,
    { ...ASK_SHAPES[kind], question: `${question}\n\nThe agent's notes on the **choice**.` },
    AGENT
  );
  return created.id;
}

/** A thread the person started, with three agent replies, the newest unread. */
async function thread(project: string): Promise<void> {
  const root = "Can the nightly export run an hour earlier?";
  const issue = await createIssue({ force: true, project, title: `${runName} ${root}` }, AGENT);
  const head = await createComment(issue.key, { body: root }, AS_PERSON);
  const replies = [];
  for (const body of [
    "Looking at the schedule now.",
    "The export finishes at 02:10 today; 01:00 leaves room for the backup.",
    "Moved it to 01:00. The first run is tonight.",
  ]) {
    replies.push(await createComment(issue.key, { body, reply_to: head.id }, AGENT));
  }
  const read = replies.at(-2);
  if (read !== undefined) await markThreadRead(head.id, read.created_at, AS_PERSON);
}

/** Two secret requests waiting on the person; only the fake broker lists one. */
async function secretRequests(): Promise<void> {
  if (!usesFakeBroker) return;
  const now = Date.now();
  await setPendingCredentialRequests(
    ["DEPLOY_TOKEN", "WAREHOUSE_PASSWORD"].map((identifier, index) => ({
      approve_url: "https://secrets.example/approve",
      approver: PERSON,
      identifiers: [identifier],
      kind: "agent_secret",
      record_id: `${runName.toLowerCase()}-${identifier.toLowerCase()}`,
      requested_at: new Date(now - (index + 1) * 600_000).toISOString(),
      session: { enrollment: null, request: null },
    }))
  );
}

/** The fork's Inbox has drawn its rows: upstream's Inbox draws no `data-inbox-row`. */
async function inboxReady(page: Page): Promise<void> {
  await expect(page.locator("[data-inbox-row]").first()).toBeVisible();
}

export const tour: TourSurface = {
  name: "inbox",
  async seed(): Promise<TourStop[]> {
    const project = `I${randomBytes(5).toString("hex").slice(0, 9).toUpperCase()}`;
    await createProject(
      { default_assignee: PERSON, key: project, name: `${runName} inbox tour` },
      AGENT
    );

    const answered = await ask(project, "withOptions", ANSWERED);
    await answerAsk(
      answered,
      { expected_edited_at: null, selected: ["Ship"], text: "Go now." },
      AS_PERSON
    );
    const snoozed = await ask(project, "oneChoice", "Which region takes the canary first?");
    await snoozeAsk(snoozed, new Date(Date.now() + 86_400_000).toISOString(), AS_PERSON);
    await ask(project, "noOptions", "What should the release note say about the outage?");
    await ask(project, "severalChoices", "Which platforms does the installer support?");
    await ask(project, "oneChoice", "Where should the migration run first?");
    await thread(project);
    await ask(project, "withOptions", OPENED);
    await secretRequests();

    const inbox = `/?${new URLSearchParams({ project })}`;
    return [
      {
        name: "inbox",
        path: inbox,
        ready: async (page) => {
          await inboxReady(page);
          // The search box's placeholder fits from 768 px; below, the box is its glyph.
          await expectHeaderFits(page);
        },
      },
      {
        name: "inbox-pane",
        path: inbox,
        ready: inboxReady,
        // A click on the row opens its pane: beside the list from 1280 px, a peek over it below.
        open: async (page) => {
          await page.locator("[data-inbox-row]").filter({ hasText: OPENED }).first().click();
          await expect(page.getByRole("region", { name: "Reading pane" })).toBeVisible();
        },
      },
      {
        name: "answers",
        path: "/answers",
        // Only the fork's list says what the person said on the row.
        ready: async (page) => {
          await expect(
            page.getByRole("link").filter({ hasText: ANSWERED }).filter({ hasText: "Answered:" })
          ).toBeVisible();
        },
      },
    ];
  },
};
