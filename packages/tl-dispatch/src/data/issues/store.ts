import type { IssueSummary } from "@/upstream/contract";
import { compareTimestamps } from "@/upstream/logic/timestamps";

export const CHANGED_READ_EVERY_MS = 30_000;
/** How often the store reads every open issue again, to repair what a changed read missed. */
export const FULL_READ_EVERY_MS = 600_000;
/** How far before the newest update a changed read starts. A write can commit minutes after the
 *  time it carries: the server's notes record an event 249 s older than one with a lower id. */
export const CHANGED_OVERLAP_MS = 300_000;

/** One read of the issue list, unpaged so it is one snapshot: every open issue, or every issue
 *  updated at or after a time, open or closed. */
export type IssueListQuery = { open: true } | { updated_since: string };

export type ListIssues = (query: IssueListQuery) => Promise<readonly IssueSummary[]>;

/** Every open issue the person can read, of every project. */
export interface OpenIssues {
  readonly byKey: ReadonlyMap<string, IssueSummary>;
  /** The newest `updated_at` of any issue read, open or closed, in the server's clock. */
  readonly newest: string | undefined;
  /** When the last full read started, in the browser's clock, which runs through a sleep. */
  readonly fullAt: number;
}

/** A store that has read an update, so a changed read has a time to start from. */
type DatedIssues = OpenIssues & { readonly newest: string };

/** Reads every open issue, or only the changed ones onto `previous`. A changed read answers
 *  `previous` itself when it changes neither its issues nor its newest update, so what is memoized
 *  on it keeps its result. */
export function readOpenIssues(
  list: ListIssues,
  previous: OpenIssues | undefined,
  now: number
): Promise<OpenIssues> {
  if (!isDated(previous) || fullReadDue(previous.fullAt, now)) {
    return readAll(list, previous?.newest, now);
  }
  return readChanged(list, previous);
}

function isDated(issues: OpenIssues | undefined): issues is DatedIssues {
  return issues?.newest !== undefined;
}

function fullReadDue(fullAt: number, now: number): boolean {
  const sinceFull = now - fullAt;
  // A clock correction of up to one tick is not worth a full read of every open issue.
  return sinceFull < -CHANGED_READ_EVERY_MS || sinceFull >= FULL_READ_EVERY_MS;
}

/** Keeps `newest` where no row is newer, so the newest update never moves back. */
async function readAll(
  list: ListIssues,
  newest: string | undefined,
  now: number
): Promise<OpenIssues> {
  const rows = await list({ open: true });
  return {
    byKey: new Map(rows.map((row) => [row.key, row])),
    newest: newestOf(rows, newest),
    fullAt: now,
  };
}

async function readChanged(list: ListIssues, previous: DatedIssues): Promise<OpenIssues> {
  const since = new Date(Date.parse(previous.newest) - CHANGED_OVERLAP_MS).toISOString();
  const rows = await list({ updated_since: since });
  const byKey = withChanges(previous.byKey, rows);
  const newest = newestOf(rows, previous.newest);
  if (byKey === previous.byKey && newest === previous.newest) return previous;
  return { ...previous, byKey, newest };
}

function isOpen(row: IssueSummary): boolean {
  return row.closed_at == null;
}

/** `byKey` with each row that changes it put or dropped, or `byKey` itself when none does. */
function withChanges(
  byKey: ReadonlyMap<string, IssueSummary>,
  rows: readonly IssueSummary[]
): ReadonlyMap<string, IssueSummary> {
  const changes = rows.filter((row) => changesStore(byKey.get(row.key), row));
  if (changes.length === 0) return byKey;
  const next = new Map(byKey);
  for (const row of changes) putOrDrop(next, row);
  return next;
}

function changesStore(held: IssueSummary | undefined, row: IssueSummary): boolean {
  if (!isOpen(row)) return held !== undefined;
  if (held === undefined) return true;
  // The server can stamp two writes with one `updated_at`; each moves `last_seq`.
  return held.updated_at !== row.updated_at || held.last_seq !== row.last_seq;
}

function putOrDrop(byKey: Map<string, IssueSummary>, row: IssueSummary): void {
  if (isOpen(row)) byKey.set(row.key, row);
  else byKey.delete(row.key);
}

function isNewer(time: string, than: string | undefined): boolean {
  return than === undefined || compareTimestamps(time, than) > 0;
}

function newestOf(rows: readonly IssueSummary[], start: string | undefined): string | undefined {
  let newest = start;
  for (const { updated_at } of rows) if (isNewer(updated_at, newest)) newest = updated_at;
  return newest;
}
