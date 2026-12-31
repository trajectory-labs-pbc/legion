import type { AskUrgency, DisplayTree, IssuePriority } from "@/upstream/contract";
import {
  askIssueKey,
  askTextSource,
  askUrgency,
  dimensionValue,
  dimensionValueLabel,
  type InboxListRow,
  type InboxThreadType,
  inheritedPriorityWords,
  rowId,
  rowLastActivityAt,
  rowPriority,
  rowType,
  type TextSource,
  textSourceKind,
  textSourceOf,
  URGENCY_LABELS,
} from "@/upstream/logic/inbox";

/** An ask's urgency, with its word. */
export interface RowUrgency {
  value: AskUrgency;
  label: string;
}

/** The priority the owning issue works at, its own or the nearest above it, with its word: P0 to
 *  P3, "P0, from ACME-1" where it is inherited, or No priority. */
export interface RowPriority {
  value: IssuePriority | null;
  label: string;
}

/** Who wrote the row: a person, by their id, or an agent, which has no face. */
export type RowActor = { agent: true } | { agent: false; id: string };

interface RowBase {
  id: string;
  type: InboxThreadType;
  /** The kind's name, as the Type filter gives it. */
  kindLabel: string;
  /** When the row was last written in. */
  at: Date;
  actor: RowActor;
  priority: RowPriority;
}

/** What a row of the Inbox shows, read from upstream's row. An ask has an urgency and no unread
 *  mark; a thread has an unread mark and no urgency. */
export type InboxRowFacts = RowBase &
  ({ kind: "ask"; urgency: RowUrgency } | { kind: "thread"; unread: boolean });

const actorOf = (author: { kind: string; id: string }): RowActor =>
  author.kind === "user" ? { agent: false, id: author.id } : { agent: true };

/** A row of the new Inbox's list, which holds no answered ask: Done is upstream's whole Inbox
 *  (page.tsx). */
export type ListedRow = Exclude<InboxListRow, { kind: "answered" }>;

/** Upstream's bands and selection hand a row back as any `InboxListRow`, so the view narrows
 *  it here where it takes the row: its drawn rows and the row its keys act on. */
export function listedRow(row: InboxListRow): ListedRow {
  if (row.kind === "answered") throw new Error("the new Inbox lists no answered ask");
  return row;
}

export function rowFacts(row: ListedRow): InboxRowFacts {
  const type = rowType(row);
  const { from, level } = rowPriority(row);
  // The viewer names only a row's assignee, never its priority.
  const word = dimensionValueLabel("priority", dimensionValue(row, "priority", ""));
  const base = {
    id: rowId(row),
    type,
    kindLabel: dimensionValueLabel("type", dimensionValue(row, "type", "")),
    at: new Date(rowLastActivityAt(row)),
    priority: {
      value: level,
      label: level === null || from === null ? word : inheritedPriorityWords(level, from),
    },
  };
  if (row.kind === "thread") {
    return {
      ...base,
      kind: "thread",
      actor: actorOf(row.thread.reply.author),
      unread: row.thread.unread,
    };
  }
  const urgency = askUrgency(row.ask.urgency);
  return {
    ...base,
    kind: "ask",
    actor: actorOf(row.ask.last_reply?.author ?? row.ask.author),
    urgency: { value: urgency, label: URGENCY_LABELS[urgency] },
  };
}

/** A line of a row that is stored markdown: an ask's question, or a thread's subject. */
export interface RowMarkdown {
  line: "title" | "preview";
  markdown: string;
  /** The reading the server made of the text, which its plain words are read from. */
  tree: DisplayTree | undefined;
  /** The record the text is, which names a `#id` in it. */
  source: TextSource | undefined;
}

/** A row's words: its owner and title on line one, and its preview on line two (INB-39). */
export interface RowText {
  /** The issue's key, the document's project, or an Agent row's session. */
  owner: string | undefined;
  title: string;
  preview: string;
  /** The line that is stored markdown, which the row draws as plain words (`usePlainRowText`). */
  markdown: RowMarkdown;
}

const firstLine = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line !== "") ?? "";

/**
 * An ask: its issue or document, and the question's first line. A thread: its owner, its subject,
 * and the last writer with the newest message's first line (INB-49).
 */
export function rowText(row: ListedRow): RowText {
  if (row.kind === "ask") {
    const { issue, document, question, question_tree } = row.ask;
    const line = firstLine(question);
    const title = issue?.title ?? document?.name;
    return {
      owner: askIssueKey(row.ask) ?? document?.project,
      title: title ?? line,
      preview: title === undefined ? "" : line,
      markdown: {
        line: title === undefined ? "title" : "preview",
        markdown: question,
        tree: question_tree,
        source: askTextSource(row.ask),
      },
    };
  }
  const { issue, document, question_document, session, subject, subject_tree, reply, kind } =
    row.thread;
  const writer = reply.author.kind === "user" ? reply.author.id : (session?.name ?? "Agent");
  return {
    owner: issue?.key ?? document?.project ?? session?.name,
    title: subject,
    preview: `${writer}: ${reply.first_line}`,
    markdown: {
      line: "title",
      markdown: subject,
      tree: subject_tree,
      source: textSourceOf(
        textSourceKind(kind),
        row.thread.thread_id,
        issue?.key,
        question_document
      ),
    },
  };
}
