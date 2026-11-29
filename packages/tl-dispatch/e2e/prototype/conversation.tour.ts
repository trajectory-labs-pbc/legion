// The prototype's conversation surface: the Agents page, one agent's live conversation, the Agents
// page with a peek open, and a document's read view. The conversation is the session's replay
// (what a running session answers a viewer with), beside the messages Dispatch keeps.
import { randomBytes, randomUUID } from "node:crypto";
import {
  type FakeSession,
  setLiveSessions,
  setSessionLastSeen,
  setSessionState,
} from "../../../dispatch/e2e/agents";
import {
  createAgentMessage,
  createArtifactAsk,
  createAsk,
  createIssue,
  createProject,
  createProjectDocument,
  publishAgentStreamFrame,
  replyToMessageDelivery,
} from "../../../dispatch/e2e/api";
import { expect, type Page } from "../test";
import { expectHeaderFits } from "./header-fit";
import type { TourStop, TourSurface } from "./tour-stop";

const AGENT = { as: "agent" } as const;
const READER = "alice";

function session(title: string, roles: string[], dir: string): FakeSession {
  return {
    capabilities: ["aside", "btw"],
    dir,
    machine_id: "build-box-2",
    roles,
    session_id: randomUUID(),
    title,
  };
}

const PLAN_TABLE = [
  "| Step | Owner | Time |",
  "| --- | --- | --- |",
  "| Pause the nightly export | Planner | 2 min |",
  "| Add the index | Planner | 6 min |",
  "| Run the export again | Test runner | 14 min |",
].join("\n");

/** The session's conversation as its replay: three of the person's turns, the agent's answers
 *  with code and a table, three tool calls of which one failed, and a turn still running. */
function replay(sessionId: string, firstMessage: string, secondMessage: string) {
  const start = Date.now() - 18 * 60_000;
  let seq = 0;
  const frames: Record<string, unknown>[] = [];
  const message = (
    id: string,
    role: "user" | "assistant",
    minute: number,
    parts: Record<string, unknown>[],
    extra: Record<string, unknown> = {}
  ) => {
    seq += 1;
    frames.push({
      kind: "message",
      message: { at: start + minute * 60_000, id, parts, role, streaming: false, ...extra },
      seq,
      v: 1,
    });
  };
  const result = (
    toolCallId: string,
    toolName: string,
    minute: number,
    output: string,
    isError = false
  ) => {
    seq += 1;
    frames.push({
      kind: "tool-result",
      result: { at: start + minute * 60_000, isError, output, toolCallId, toolName },
      seq,
      v: 1,
    });
  };
  message(
    "u1",
    "user",
    0,
    [
      {
        text: "The nightly export took 41 minutes last night. Can you find out why?",
        type: "text",
      },
    ],
    {
      dispatchMessageId: firstMessage,
    }
  );
  message("a1", "assistant", 1, [
    { text: "I'll start with the export's own log and the query plan.", type: "text" },
    {
      argsText: JSON.stringify({ command: "tail -n 200 logs/export.log" }, null, 2),
      toolCallId: "t1",
      toolName: "bash",
      type: "tool-call",
    },
    {
      argsText: JSON.stringify({ path: "jobs/export/query.sql" }, null, 2),
      toolCallId: "t2",
      toolName: "read",
      type: "tool-call",
    },
    {
      text: [
        "The slow part is one query. It scans the whole `events` table because the filter on `created_at` has no index:",
        "",
        "```sql",
        "SELECT account_id, count(*)",
        "FROM events",
        "WHERE created_at >= now() - interval '1 day'",
        "GROUP BY account_id;",
        "```",
        "",
        "The table grew from **12 M** to **48 M** rows this month, so the scan grew with it.",
      ].join("\n"),
      type: "text",
    },
  ]);
  result(
    "t1",
    "bash",
    1,
    "export started 01:00:02\nquery 3/4 took 2391 s\nexport finished 01:41:17"
  );
  result(
    "t2",
    "read",
    1,
    "SELECT account_id, count(*)\nFROM events\nWHERE created_at >= now() - interval '1 day'\nGROUP BY account_id;"
  );
  message(
    "u2",
    "user",
    5,
    [{ text: "Good find. What would you change, and how long would it take?", type: "text" }],
    {
      dispatchMessageId: secondMessage,
    }
  );
  message("a2", "assistant", 6, [
    { text: "Here is the plan I'd follow:", type: "text" },
    { text: PLAN_TABLE, type: "text" },
    {
      argsText: JSON.stringify(
        { command: "bun run migrate --dry-run add-events-created-at-index" },
        null,
        2
      ),
      toolCallId: "t3",
      toolName: "bash",
      type: "tool-call",
    },
  ]);
  result(
    "t3",
    "bash",
    7,
    "error: migration add-events-created-at-index needs a lock the export holds\nexit code 1",
    true
  );
  message(
    "a3",
    "assistant",
    8,
    [
      {
        text: "The dry run failed: the export still holds a lock on `events`. I'm waiting for it to finish, then I'll build the index with `CREATE INDEX CONCURRENTLY` so nothing else waits on it.",
        type: "text",
      },
    ],
    { streaming: true }
  );
  return { frames, session_id: sessionId, v: 1 };
}

const DOCUMENT = [
  "# Export runbook",
  "",
  "How the nightly export runs, and what to do when it is slow.",
  "",
  "## When it runs",
  "",
  "The export starts at 01:00 and usually ends before 01:20. It writes one file per account.",
  "",
  "- It reads the last day of `events`.",
  "- It pauses while a migration holds a lock.",
  "- It retries a failed account twice.",
  "",
  "## Checking a slow run",
  "",
  "Read the timing of each query in the log:",
  "",
  "```sh",
  "grep 'query' logs/export.log | sort -k4 -n | tail",
  "```",
  "",
  "A query over 600 s is slow. The usual cause is a missing index on the filter column.",
  "",
  "## Rolling back",
  "",
  "Stop the export, drop the new index, and run the export again by hand.",
  "",
  "1. `bun run export --stop`",
  "2. `bun run migrate --down add-events-created-at-index`",
  "3. `bun run export --now`",
].join("\n");

async function waitForForkList(page: Page): Promise<void> {
  await expect(page.getByRole("heading", { level: 1, name: "Agents" })).toBeVisible();
  await expect(page.locator('[data-slot="group-header"]').first()).toBeVisible();
  // The planner works, so the list has an Active band.
  await expect(
    page.locator('[data-slot="group-header"]').filter({ hasText: "Active" })
  ).toBeVisible();
}

export const tour: TourSurface = {
  name: "conversation",
  seed: async (): Promise<TourStop[]> => {
    const key = `C${randomBytes(4).toString("hex").slice(0, 7).toUpperCase()}`;
    await createProject({ default_assignee: READER, key, name: "Export service" }, AGENT);

    const planner = session("Release planner", ["planner"], "/srv/export");
    const writer = session("Docs writer", ["writer"], "/srv/docs");
    const runner = session("Test runner", ["tester"], "/srv/export");
    const indexer = {
      ...session("Search indexer", ["indexer"], "/srv/search"),
      last_seen: Date.now() - 40 * 60_000,
    };
    const reviewer = session("Reviewer", ["reviewer"], "/srv/review");
    await setLiveSessions([planner, writer, runner, indexer, reviewer]);
    await setSessionLastSeen(indexer.session_id, Date.now() - 40 * 60_000);
    await setSessionState(reviewer.session_id, "unresponsive");
    await setSessionLastSeen(reviewer.session_id, Date.now() - 25 * 60_000);

    // The planner's conversation: two messages the session took as its own turns, then one sent
    // while it still works, which waits.
    const first = await createAgentMessage(planner.session_id, {
      body: "The nightly export took 41 minutes last night. Can you find out why?",
      delivery: "aside",
    });
    const second = await createAgentMessage(planner.session_id, {
      body: "Good find. What would you change, and how long would it take?",
      delivery: "aside",
    });
    await publishAgentStreamFrame(
      planner.session_id,
      replay(planner.session_id, first.id, second.id),
      "replay"
    );
    await createAgentMessage(planner.session_id, {
      body: "Once the index is in, run the export once by hand and send me the timing.",
      delivery: "aside",
    });
    // The planner is at work: an event of its own in the last two minutes puts it in the Active
    // band, so the list's glyph and the chat's bar show the turn it is writing.
    await createIssue(
      { project: key, title: "Index events.created_at for the nightly export" },
      { actor: { id: planner.session_id, kind: "session" }, as: "agent" }
    );

    // The writer waits on the reader: a question on an issue, and a reply they have not read.
    const issue = await createIssue(
      { project: key, title: "Document the export's rollback" },
      AGENT
    );
    await createAsk(
      issue.key,
      { question: "Should the runbook cover the weekly export too, or only the nightly one?" },
      { actor: { id: writer.session_id, kind: "session" }, as: "agent" }
    );
    const asked = await createAgentMessage(writer.session_id, {
      body: "How far along is the runbook?",
      delivery: "aside",
    });
    await replyToMessageDelivery(
      asked.id,
      {
        attempt: 1,
        body: "The first three sections are written. **Rolling back** needs your review.",
      },
      { id: writer.session_id, kind: "session" }
    );

    const document = await createProjectDocument(key, {
      content: DOCUMENT,
      name: "Export runbook",
    });
    await createArtifactAsk(
      document.artifact.id,
      {
        anchor: { artifact: document.artifact.id, quote: "A query over 600 s is slow." },
        options: [
          { description: "Matches what the export does today.", label: "Keep 600 s" },
          { description: "Catches a slow run sooner.", label: "Lower it to 300 s" },
        ],
        question: "Is 600 s the right line for a slow query?",
      },
      { actor: { id: writer.session_id, kind: "session" }, as: "agent" }
    );

    return [
      {
        name: "agents",
        path: "/agents",
        ready: async (page) => {
          await waitForForkList(page);
          // On a phone the search and Filter are glyphs, so the title keeps the row.
          await expectHeaderFits(page);
        },
      },
      {
        name: "live",
        path: `/agents/${planner.session_id}/live`,
        ready: async (page) => {
          await expect(page.getByTestId("fork-agent-conversation")).toBeVisible();
          await expect(page.locator('[data-tool-state="failed"]')).toBeVisible();
          await expect(page.getByText("Queued")).toBeVisible();
          // The bar's glyph is the list row's: the planner is active while its turn writes.
          await expect(
            page
              .getByRole("navigation", { name: "Breadcrumb" })
              .getByRole("img", { name: "Active" })
          ).toBeVisible();
        },
      },
      {
        name: "agents-peek",
        // The peek is in the address, as on every list.
        path: `/agents?item=${planner.session_id}`,
        ready: async (page) => {
          await waitForForkList(page);
          await expect(page.getByTestId("agent-peek")).toBeVisible();
        },
      },
      {
        name: "document",
        path: `/projects/${key}/documents/${document.artifact.slug}`,
        ready: async (page) => {
          await expect(page.getByTestId("document-read-view")).toBeVisible();
          await expect(page.getByRole("heading", { name: "Checking a slow run" })).toBeVisible();
          // On a phone Edit is its pencil, so the breadcrumb keeps the row.
          await expectHeaderFits(page);
        },
      },
      {
        // The same document with an option picked: the row it marks and the Send disc it arms.
        name: "document-picked",
        path: `/projects/${key}/documents/${document.artifact.slug}`,
        ready: async (page) => {
          await expect(page.getByTestId("document-read-view")).toBeVisible();
          await expect(
            page.getByTestId("document-read-view").getByRole("radio", { name: /Keep 600 s/ })
          ).toBeVisible();
        },
        open: async (page) => {
          const ask = page.locator('[data-slot="document-ask"]');
          await ask.getByRole("radio", { name: /Keep 600 s/ }).click();
          await expect(ask.getByRole("radio", { name: /Keep 600 s/ })).toBeChecked();
          await expect(ask.locator("label[data-picked]")).toHaveCount(1);
          await ask.scrollIntoViewIfNeeded();
        },
      },
      {
        // The same document at the end of its text: below 1280 px its last line clears the folded
        // margin sheet's bar.
        name: "document-end",
        path: `/projects/${key}/documents/${document.artifact.slug}`,
        ready: async (page) => {
          await expect(page.getByTestId("document-read-view")).toBeVisible();
          await expect(page.getByRole("heading", { name: "Rolling back" })).toBeAttached();
        },
        open: async (page) => {
          const body = page.locator(
            '[data-testid="document-read-view"] [data-slot="record-view-body"]'
          );
          await body.evaluate((element) => element.scrollTo({ top: element.scrollHeight }));
          const article = body.locator("article");
          await expect(article).toBeInViewport();
          const sheet = page.locator('[data-testid="margin-sheet"][data-expanded="false"]');
          const bar = await sheet.boundingBox();
          const viewport = page.viewportSize();
          // From 1280 px the sheet is a column beside the text, not a bar under it.
          if (bar === null || viewport === null || viewport.width >= 1280) return;
          const text = await article.boundingBox();
          expect(text).not.toBeNull();
          expect((text?.y ?? 0) + (text?.height ?? 0)).toBeLessThanOrEqual(bar.y);
        },
      },
    ];
  },
};
