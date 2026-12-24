// The records of the issue page's browser tests: one issue in the middle of its work, with a spec,
// a plan and its runs, sub-issues in each part of the lifecycle, questions and comments. It is made
// through upstream's api.ts, on the local stack alone: it writes the daemon's step records.
import {
  claimIssue,
  createAsk,
  createComment,
  createIssue,
  createIssueArtifact,
  createMessage,
  createProject,
  patchIssue,
  putStep,
  recordCheckResult,
} from "../../../dispatch/e2e/api";
import { putPlan } from "../../../dispatch/e2e/issue-page-m";
import { sessionIds } from "../../../dispatch/e2e/session-ids";
import { asWorkspaceSession } from "../../../dispatch/e2e/workspace";

const AGENT = { as: "agent" } as const;
const PULL = "https://github.com/acme/checkout/pull";

const SPEC = `# Retry card payments safely

A customer whose bank times out sees an error, presses Pay again, and is charged twice. Each payment gets one key, so a retry finishes the first charge instead of starting another.

## What changes

:::requirement{#r1}
The checkout sends one idempotency key for each basket, and keeps it until the basket changes.
:::

:::requirement{#r2}
The payment service answers a repeated key with the first result.
:::

:::requirement{#r3}
A timeout shows "We are still checking with your bank", never "Payment failed".
:::

## Out of scope

Refunds keep their own flow. Gift cards never time out, so they need no key.

## How we know it works

Run the bank simulator with a 30 second delay, press Pay three times, and find one charge.
`;

const PLAN = `# Plan

1. Store the key beside the basket.
2. Answer a repeated key from the first result.
3. Replace the timeout message.
`;

/** The checks of the verification document, each with the result its newest run gave. */
const CHECKS = [
  {
    id: "c1",
    serves: "r2",
    result: "pass",
    text: "Three presses under a 30 second delay make one charge.",
  },
  { id: "c2", serves: "r1", result: "fail", text: "A changed basket makes a new key." },
  {
    id: "c3",
    serves: "r3",
    result: undefined,
    text: "A timeout shows the still-checking message.",
  },
] as const;

interface SubIssue {
  title: string;
  status?: string;
  /** The session that holds it. */
  holder?: string;
  pull?: number;
  /** The place in the list of the sub-issue it waits on. */
  waitsOn?: number;
}

/** In the order they are filed, which is not the order the page lists them in. */
const SUB_ISSUES: readonly SubIssue[] = [
  { title: "Store one key for each basket", status: "done", pull: 412 },
  { title: "Show the still-checking message", status: "todo", waitsOn: 2 },
  {
    title: "Answer a repeated key with the first result",
    status: "in_progress",
    holder: sessionIds.planner,
    pull: 431,
  },
  {
    title: "Expire keys after 24 hours",
    status: "needs_review",
    holder: sessionIds.reviewer,
    pull: 428,
  },
  { title: "Add the bank simulator's delay option", status: "done", pull: 405 },
  { title: "Alert when one basket makes two charges", status: "backlog" },
  { title: "Send the key from the mobile checkout", status: "testing", holder: sessionIds.tester },
];

export interface SeededIssue {
  readonly key: string;
  /** The sub-issues' keys, in the order of `SUB_ISSUES`. */
  readonly children: readonly string[];
}

/** The whole issue in project `project`, its questions waiting on `person`. */
export async function seedIssue(project = "PAY", person = "alice"): Promise<SeededIssue> {
  await createProject({ key: project, name: "Payments", default_assignee: person }, AGENT);
  const { key } = await createIssue(
    {
      assignee: person,
      labels: ["checkout", "reliability"],
      priority: 1,
      project,
      spec: SPEC,
      title: "Retry card payments without charging twice",
    },
    AGENT
  );
  const children: string[] = [];
  for (const { title } of SUB_ISSUES) {
    children.push((await createIssue({ parent: key, project, title }, AGENT)).key);
  }
  await patchIssue(key, { status: "in_progress" }, AGENT);
  for (const [index, { status, holder, pull, waitsOn }] of SUB_ISSUES.entries()) {
    const child = children[index] as string;
    if (holder !== undefined) await claimIssue(child, asWorkspaceSession(holder));
    await patchIssue(
      child,
      {
        ...(status === undefined ? {} : { status }),
        ...(pull === undefined ? {} : { external_links: [{ url: `${PULL}/${pull}` }] }),
        ...(waitsOn === undefined ? {} : { blocked_by: [children[waitsOn] as string] }),
      },
      AGENT
    );
  }
  await claimIssue(key, asWorkspaceSession(sessionIds.planner));

  await createIssueArtifact(key, { content: PLAN, name: "plan.md" }, AGENT);
  await createIssueArtifact(key, { content: checksDocument(key), name: "verification.md" }, AGENT);
  await createIssueArtifact(
    key,
    {
      content: "# Bank timeouts\n\nThe slowest bank answers after 28 seconds.\n",
      name: "timeouts.md",
    },
    AGENT
  );
  for (const { id, result } of CHECKS) {
    if (result === undefined) continue;
    await recordCheckResult(
      key,
      {
        check: id,
        commit: "4b1c9d2e7f8a6b5c3d2e1f0a9b8c7d6e5f4a3b2c",
        failed: result === "fail" ? 1 : 0,
        negative_control: "Sent no key, and the run made two charges.",
        observed: result === "fail" ? "1 failed" : "1 passed",
        role: "tester",
        run: "bun run e2e",
        surface: "browser",
        verdict: result,
      },
      asWorkspaceSession(sessionIds.tester)
    );
  }
  await seedRuns(key);

  const planner = asWorkspaceSession(sessionIds.planner);
  await createAsk(
    key,
    {
      options: [
        { description: "Matches the bank's own window for duplicates.", label: "24 hours" },
        { description: "Covers a weekend outage. Costs more storage.", label: "7 days" },
      ],
      question: "How long should a payment key stay valid?",
      urgency: "high",
    },
    planner
  );
  await createAsk(
    key,
    { question: "Who signs off the new timeout message?", urgency: "med" },
    asWorkspaceSession(sessionIds.reviewer)
  );
  await createMessage(
    key,
    { body: "The key is stored with the basket. Next is the replay." },
    planner
  );
  await createComment(
    key,
    {
      anchor: { artifact: "spec", quote: "keeps it until the basket changes" },
      body: "Does this also cover a second browser tab?",
    },
    planner
  );
  return { children, key };
}

const checksDocument = (key: string) =>
  `# Verification\n\n${CHECKS.map(
    ({ id, serves, text }) =>
      `:::check{#${id} serves="dispatch://${key}/spec#b-${serves}" surface="browser" run="bun run e2e"}\n${text}\n:::\n`
  ).join("\n")}`;

/** The runs of the plan's tasks: one task done, one with a review that sent it back, one waiting. */
async function seedRuns(key: string): Promise<void> {
  await putPlan(key, [
    { id: "store-the-key", needs: [], steps: ["implementer", "reviewer"] },
    {
      id: "replay-the-result",
      needs: ["store-the-key"],
      steps: ["implementer", "reviewer", "tester"],
    },
    { id: "timeout-message", needs: ["replay-the-result"], steps: ["implementer", "reviewer"] },
  ]);
  const day = new Date(Date.now() - 24 * 60 * 60_000).toISOString().slice(0, 10);
  const run = (
    task: string,
    step: number,
    role: string,
    from: string,
    end?: { at: string; result: "passed" | "failed"; returned_to?: number }
  ) => {
    const { at, ...result } = end ?? {};
    return putStep(key, crypto.randomUUID(), {
      agent: `legion-${key.toLowerCase()}-${role}`,
      generation: 1,
      kind: "step",
      model: "anthropic/claude-opus-5",
      role,
      started_at: `${day}T${from}:00Z`,
      step,
      task,
      type: role === "reviewer" ? "review" : role === "tester" ? "test" : "implementation",
      ...(at === undefined ? {} : { ended_at: `${day}T${at}:00Z`, ...result }),
    });
  };
  await run("store-the-key", 1, "implementer", "08:00", { at: "08:42", result: "passed" });
  await run("store-the-key", 2, "reviewer", "08:45", { at: "09:01", result: "passed" });
  await run("replay-the-result", 1, "implementer", "09:10", { at: "10:05", result: "passed" });
  await run("replay-the-result", 2, "reviewer", "10:08", {
    at: "10:30",
    result: "failed",
    returned_to: 1,
  });
  await run("replay-the-result", 1, "implementer", "10:31");
}
