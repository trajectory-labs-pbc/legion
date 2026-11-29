import { describe, expect, test } from "bun:test";

import type { InboxRow, MyReplyRow } from "@/upstream/contract";
import { INBOX_ASKS, UNREAD_THREAD } from "../../../tests/inbox";
import { agentRow, replyRow } from "../../../tests/upstream";
import { reader } from "../../../tests/writes";
import {
  groupGlyphField,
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

  test("a group's glyph is the field its rows share; none for Later, Needs you and other fields", () => {
    expect(groupGlyphField("urgency", "high")).toBe("urgency");
    expect(groupGlyphField("needs-you", "blocking")).toBe("urgency");
    expect(groupGlyphField("priority", "0")).toBe("priority");
    expect(groupGlyphField("type", "question")).toBe("type");
    expect(groupGlyphField("priority", "later")).toBeUndefined();
    expect(groupGlyphField("needs-you", NEEDS_YOU_GROUP_KEY)).toBeUndefined();
    expect(groupGlyphField("project", "CORE")).toBeUndefined();
    expect(groupGlyphField("waiting-on", "human")).toBeUndefined();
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

  test("narrows by the search text", () => {
    expect(shape({ q: "no row holds this" })).toEqual([]);
  });
});

describe("what the Inbox's search words match", () => {
  /** Whether the list of `asks` and `threads` keeps a row under the search text `q`. */
  const kept = (q: string, asks: readonly InboxRow[], threads: readonly MyReplyRow[] = []) =>
    inboxList({
      asks,
      threads,
      address: { group: "needs-you", q },
      viewer: reader.login,
      now: NOW,
      nameAgent: (agent) => (typeof agent === "string" ? agent : "the agent"),
    }).groups.some((group) => group.rows.length > 0);

  test("INB-69 an ask matches on its issue key and title, its question, an approval's prefix and its author", () => {
    const onIssue = ask("cache", {
      author: { id: "session-9", kind: "session" },
      issue: { assignee: reader.login, key: "CORE-7", title: "Cache warmup" },
      issue_key: "CORE-7",
      // The server names the document on an issue's ask too; only a row with no issue matches it.
      document: { name: "Design notes", project: "CORE", slug: "notes" },
      question: "Which store?",
    });
    for (const q of ["core-7", "CACHE", "warmup which", "store", "session-9"]) {
      expect(kept(q, [onIssue])).toBe(true);
    }
    expect(kept("notes", [onIssue])).toBe(false);
    expect(kept("notes", [INBOX_ASKS.decisionInDocument])).toBe(true);
    // An approval's question carries its generated prefix.
    expect(kept("approve", [INBOX_ASKS.approval])).toBe(true);
  });

  test("INB-70 a Reply row matches on its issue, a document with no issue, its subject and last writer; an Agent row on its session", () => {
    const onIssue = replyRow("t-issue", {
      issue: { key: "CORE-9", title: "Billing export" },
      subject: "Root cause",
      document: { name: "Runbook", project: "CORE", slug: "runbook" },
    });
    for (const q of ["core-9", "billing", "root cause", "s1"]) {
      expect(kept(q, [], [onIssue])).toBe(true);
    }
    expect(kept("runbook", [], [onIssue])).toBe(false);
    const inDocument = replyRow("t-doc", {
      issue: undefined,
      document: { name: "Runbook", project: "CORE", slug: "runbook" },
    });
    expect(kept("runbook", [], [inDocument])).toBe(true);
    const toAgent = agentRow("t-agent", { session: { id: "session-42", name: "Release planner" } });
    for (const q of ["session-42", "release planner"]) {
      expect(kept(q, [], [toAgent])).toBe(true);
    }
    expect(kept("no-such-word", [], [onIssue, inDocument, toAgent])).toBe(false);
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
