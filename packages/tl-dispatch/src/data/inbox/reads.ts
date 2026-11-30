import { api } from "@/upstream/api";
import type {
  CredentialPendingResponse,
  CredentialPendingRow,
  InboxRow,
  MyRepliesResponse,
} from "@/upstream/contract";
import {
  awaitsDecision,
  type CredentialRequests,
  compareTimestamps,
  isTimestamp,
  waitingOnYou,
} from "@/upstream/logic/inbox";
import {
  credentialPendingQuery,
  inboxQuery,
  inboxThreadsQuery,
  myRepliesCountQuery,
} from "@/upstream/queries";
import { type Read, useRead } from "../read";
import { isPerson, useSession } from "../session";

// Each read is upstream's query under its key, so upstream's event refresh keeps it fresh.

export type { CredentialPendingRow, InboxRow } from "@/upstream/contract";
export type { CredentialRequests } from "@/upstream/logic/inbox";

/** Every open ask the reader can see. */
export function useInboxAsks<T = InboxRow[]>(select?: (asks: InboxRow[]) => T): Read<T> {
  return useRead(inboxQuery(), { select });
}

/**
 * The reader's own threads, read or not, less those they dismissed. It asks only for a person
 * and while `enabled` (upstream asks nothing for a list narrowed to asks); until then it is
 * loading.
 */
export function useInboxThreads<T = MyRepliesResponse>({
  enabled = true,
  select,
}: {
  enabled?: boolean;
  select?: (threads: MyRepliesResponse) => T;
} = {}): Read<T> {
  const person = isPerson(useSession());
  return useRead({ ...inboxThreadsQuery(), enabled: person && enabled }, { select });
}

/** How many of the reader's threads are unread; for a person only, as upstream asks. */
export function useUnreadThreadTotal(): Read<number> {
  return useRead({ ...myRepliesCountQuery(), enabled: isPerson(useSession()) });
}

/** The credential requests waiting on the reader: `null` is a Dispatch with no secrets broker. */
export function useCredentialRequests<T = CredentialPendingResponse | null>(
  select?: (pending: CredentialPendingResponse | null) => T
): Read<T> {
  return useRead(credentialPendingQuery(), { select });
}

/** The credential requests as upstream's section reads them: listed, still loading, or failed
 *  with no list ever read. A failed refresh keeps the last list, which stays listed. While a
 *  first failure is read again, it stays failed, where upstream's line goes away for the read. */
export function credentialRequestsOf(
  read: Read<CredentialPendingResponse | null>
): CredentialRequests {
  if (read.state === "loading") return { requests: [], status: "loading" };
  if (read.state === "error") return { requests: [], status: "failed" };
  return { requests: read.data?.pending ?? [], status: "listed" };
}

/**
 * When the oldest thing waiting on the reader began to wait: their own waiting asks and the
 * credential requests they may still decide, as upstream's banner counted them. An expired request
 * waits on nobody, and a time that cannot be read is never the oldest (INB-95). Undefined when
 * nothing waits, or no time can be read.
 */
export function oldestWaiting(
  asks: readonly InboxRow[],
  requests: readonly CredentialPendingRow[],
  viewer: string | undefined
): string | undefined {
  const since = [
    ...waitingOnYou(asks, viewer).map((ask) => ask.created_at),
    ...requests.filter(awaitsDecision).map((request) => request.requested_at),
  ];
  return since
    .filter(isTimestamp)
    .reduce<string | undefined>(
      (earlier, at) => (earlier === undefined || compareTimestamps(at, earlier) < 0 ? at : earlier),
      undefined
    );
}

/**
 * How many of the reader's own questions wait on them in one project, as upstream's project
 * header counts them: the project's open asks, read under upstream's key for that list, that
 * `waitingOnYou` keeps. No credential request counts, since a request belongs to no project, and
 * nothing counts until the login resolves.
 */
export function useProjectWaitingOnYou(project: string): number {
  const asks = useRead({ queryKey: ["inbox", project], queryFn: () => api.getInbox(project) });
  const session = useSession();
  const viewer = session.state === "ready" ? session.data.login : undefined;
  return asks.state === "ready" ? waitingOnYou(asks.data, viewer).length : 0;
}
