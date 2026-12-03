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

/** Answers one read of the issue list. */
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
 *  `previous` itself when no row changed it, so what is memoized on it keeps its result. */
export function readOpenIssues(
  list: ListIssues,
  previous: OpenIssues | undefined,
  now: number
): Promise<OpenIssues> {
  return canReadChanged(previous, now)
    ? readChanged(list, previous)
    : readAll(list, previous?.newest, now);
}

function canReadChanged(previous: OpenIssues | undefined, now: number): previous is DatedIssues {
  if (previous?.newest === undefined) return false;
  const sinceFull = now - previous.fullAt;
  // A clock correction of up to one tick is not worth a full read of every open issue.
  return sinceFull >= -CHANGED_READ_EVERY_MS && sinceFull < FULL_READ_EVERY_MS;
}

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
  const changes = rows.filter((row) => changesStore(previous.byKey.get(row.key), row));
  const newest = newestOf(rows, previous.newest);
  if (changes.length === 0 && newest === previous.newest) return previous;
  return { ...previous, byKey: withChanges(previous.byKey, changes), newest };
}

const isOpen = (row: IssueSummary) => row.closed_at == null;

/** Whether `row` changes a store that holds `held` under its key. */
function changesStore(held: IssueSummary | undefined, row: IssueSummary): boolean {
  if (!isOpen(row)) return held !== undefined;
  // The server can stamp two writes with one `updated_at`; each moves `last_seq`.
  return held?.updated_at !== row.updated_at || held.last_seq !== row.last_seq;
}

function withChanges(
  byKey: ReadonlyMap<string, IssueSummary>,
  changes: readonly IssueSummary[]
): ReadonlyMap<string, IssueSummary> {
  if (changes.length === 0) return byKey;
  const next = new Map(byKey);
  for (const row of changes) apply(next, row);
  return next;
}

function apply(byKey: Map<string, IssueSummary>, row: IssueSummary): void {
  if (isOpen(row)) byKey.set(row.key, row);
  else byKey.delete(row.key);
}

const isNewer = (time: string, than: string | undefined) =>
  than === undefined || compareTimestamps(time, than) > 0;

function newestOf(rows: readonly IssueSummary[], start: string | undefined): string | undefined {
  let newest = start;
  for (const { updated_at } of rows) if (isNewer(updated_at, newest)) newest = updated_at;
  return newest;
}
