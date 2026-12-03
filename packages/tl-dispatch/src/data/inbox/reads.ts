import type { CredentialPendingResponse, InboxRow, MyRepliesResponse } from "@/upstream/contract";
import type { CredentialRequests } from "@/upstream/logic/inbox";
import {
  credentialPendingQuery,
  inboxQuery,
  inboxThreadsQuery,
  myRepliesCountQuery,
  usersQuery,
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

const loginsOf = (people: readonly { login: string }[]) => people.map((person) => person.login);

/** Every person's login. It asks only once `enabled`, and keeps the answer from then on, as
 *  upstream's assignee filter does on its first open (INB-80). */
export function useInboxPeople(enabled: boolean): Read<string[]> {
  return useRead({ ...usersQuery(), enabled }, { select: loginsOf });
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
