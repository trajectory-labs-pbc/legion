import { describe, expect, test } from "bun:test";

import type { InboxRow } from "@/upstream/contract";
import { INBOX_ASKS, UNREAD_THREAD } from "../../../tests/inbox";
import { agentRow, replyRow } from "../../../tests/upstream";
import { reader } from "../../../tests/writes";
import {
  groupShowsUrgency,
  type InboxListAddress,
  inboxList,
  NEEDS_YOU_GROUP_KEY,
  nextPageSize,
  pageOfRows,
} from "./list";

const NOW = Date.parse("2026-11-25T12:00:00Z");
const ask = (id: string, overrides: Partial<InboxRow>): InboxRow => ({
  ...INBOX_ASKS.withOptions,
  id,
  ...overrides,
});
const ASKS = [
  ask("mine", { urgency: "high" }),
  ask("agents", { waiting_on: "agent", urgency: "blocking" }),
  ask("snoozed", { snoozed_until: "2026-11-26T09:00:00Z", urgency: "high" }),
  ask("theirs", { waiting_on_person: "someone" }),
];
const list = (address: Partial<InboxListAddress>) =>
  inboxList({
    asks: ASKS,
    threads: [UNREAD_THREAD],
    address: { group: "needs-you", ...address },
    viewer: reader.login,
    now: NOW,
    nameAgent: (agent) => (typeof agent === "string" ? agent : "the agent"),
  });
const ids = (rows: readonly { kind: string }[]) =>
  rows.map((row) => ("ask" in row ? (row.ask as InboxRow).id : "thread"));
const shape = (address: Partial<InboxListAddress>) =>
  list(address).groups.map((group) => [group.key, ids(group.rows)]);

describe("the Inbox's list", () => {
  test("puts the threads and the person's asks in Needs you, then each other ask by urgency, then Later", () => {
    const [first, ...rest] = shape({});
    expect(first?.[0]).toBe(NEEDS_YOU_GROUP_KEY);
    expect([...(first?.[1] ?? [])].sort()).toEqual(["mine", "thread"]);
    expect(rest).toEqual([
      ["blocking", ["agents"]],
      ["later", ["snoozed"]],
    ]);
    expect(list({}).own).toBe(true);
  });

  test("names the first group for whose list it is", () => {
    expect(list({}).groups[0]?.label).toBe("Waiting on you");
    const other = list({ assignees: ["someone"] });
    expect(other.own).toBe(false);
    expect(other.groups[0]?.label).toBe("Waiting on a person");
  });

  test("keeps upstream's groupings: Priority bands every row by its priority", () => {
    const keys = list({ group: "priority" }).groups.map((group) => group.key);
    expect(keys).not.toContain(NEEDS_YOU_GROUP_KEY);
    expect(keys.at(-1)).toBe("later");
  });

  test("narrows to the asks of the first band with ?section=needs-you, and to an agent's asks", () => {
    expect(shape({ section: "needs-you" })).toEqual([[NEEDS_YOU_GROUP_KEY, ["mine"]]]);
    expect(shape({ agent: "someone-else" })).toEqual([]);
  });

  test("an urgency group shows the urgency, and Needs you and Later do not", () => {
    expect(groupShowsUrgency("needs-you", "blocking")).toBe(true);
    expect(groupShowsUrgency("needs-you", NEEDS_YOU_GROUP_KEY)).toBe(false);
    expect(groupShowsUrgency("needs-you", "later")).toBe(false);
    expect(groupShowsUrgency("urgency", "high")).toBe(true);
    expect(groupShowsUrgency("urgency", "later")).toBe(false);
    expect(groupShowsUrgency("priority", "P0")).toBe(false);
  });

  test("names the agent it is narrowed to, as its asks wrote it, else by its id alone", () => {
    const author = { ...INBOX_ASKS.withOptions.author, kind: "session" as const, id: "agent-1" };
    const named = (agent: string) =>
      inboxList({
        asks: [ask("by-agent", { author })],
        threads: [],
        address: { group: "needs-you", agent },
        viewer: reader.login,
        now: NOW,
        nameAgent: (part) => JSON.stringify(part),
      }).agentName;
    expect(named("agent-1")).toBe(JSON.stringify({ actor: author }));
    expect(named("agent-2")).toBe(JSON.stringify({ sessionId: "agent-2" }));
    expect(list({}).agentName).toBeUndefined();
  });
});

describe("the Inbox's search", () => {
  const SEARCHED = {
    asks: [
      ask("on-issue", {
        author: { id: "planner-7", kind: "session" },
        document: { name: "Rollout spec", project: "CORE", slug: "rollout" },
        question: "Which canary region?",
      }),
      ask("approval", {
        ...INBOX_ASKS.approval,
        id: "approval",
        issue: undefined,
        issue_key: null,
        question: `${INBOX_ASKS.approval.question} Ship it today.`,
      }),
      ask("on-document", {
        document: { name: "Pricing notes", project: "CORE", slug: "pricing" },
        issue: undefined,
        issue_key: null,
        question: "Is the tier right?",
      }),
    ],
    threads: [
      replyRow("reply", {
        issue: { key: "OPS-4", title: "Pager rota" },
        reply: { ...UNREAD_THREAD.reply, author: { id: "oncall-bot", kind: "session" } },
        subject: "Swap the weekend",
      }),
      replyRow("reply-on-document", {
        document: { name: "Runbook", project: "CORE", slug: "runbook" },
        issue: undefined,
        subject: "Pager notes",
      }),
      agentRow("agent", { session: { id: "sess-42", name: "Builder" }, subject: "Status" }),
    ],
  };
  const found = (q: string) =>
    inboxList({
      ...SEARCHED,
      // Everyone's list, so the assignee filter keeps every row.
      address: { assignees: [], group: "none", q },
      viewer: reader.login,
      now: NOW,
      nameAgent: () => "the agent",
    }).groups.flatMap((group) =>
      group.rows.map((row) => (row.kind === "ask" ? row.ask.id : row.thread.thread_id))
    );

  test("INB-68 every typed word must match, in any order and any case; no text keeps every row", () => {
    expect(found("REGION canary")).toEqual(["on-issue"]);
    expect(found("canary tier")).toEqual([]);
    expect(found("").sort()).toEqual([
      "agent",
      "approval",
      "on-document",
      "on-issue",
      "reply",
      "reply-on-document",
    ]);
  });

  test("INB-69 an ask matches on its issue, the document only where it has no issue, the question and its author", () => {
    expect(found("core-1")).toEqual(["on-issue"]);
    expect(found("release train")).toEqual(["on-issue"]);
    expect(found("pricing")).toEqual(["on-document"]);
    expect(found("rollout")).toEqual([]);
    expect(found("tier")).toEqual(["on-document"]);
    expect(found("planner-7")).toEqual(["on-issue"]);
    // An approval's generated words are in its question.
    expect(found("spec.md version 12")).toEqual(["approval"]);
  });

  test("INB-70 a Reply row matches on its issue, subject and last writer; an Agent row on its session", () => {
    expect(found("ops-4 pager")).toEqual(["reply"]);
    expect(found("weekend")).toEqual(["reply"]);
    expect(found("oncall-bot")).toEqual(["reply"]);
    expect(found("runbook")).toEqual(["reply-on-document"]);
    expect(found("sess-42")).toEqual(["agent"]);
    expect(found("builder")).toEqual(["agent"]);
  });
});

describe("pageOfRows", () => {
  const rows = Array.from({ length: 121 }, (_, at) => at);

  test("draws 50 rows a page, and holds the rest behind Show more", () => {
    expect(pageOfRows(rows, 1)).toEqual({ drawn: rows.slice(0, 50), held: 71 });
    expect(pageOfRows(rows, 2).held).toBe(21);
    expect(pageOfRows(rows, 3)).toEqual({ drawn: rows, held: 0 });
  });

  test("Show more draws a page, or the rest when fewer wait", () => {
    expect(nextPageSize(71)).toBe(50);
    expect(nextPageSize(21)).toBe(21);
  });
});
