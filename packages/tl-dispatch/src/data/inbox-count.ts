import { useQuery } from "@tanstack/react-query";
import { inboxNumber } from "@/upstream/data-hooks";
import {
  asksWaitingCountQuery,
  credentialPendingQuery,
  myRepliesCountQuery,
} from "@/upstream/queries";
import { useReadFailure } from "./read-failure";
import { isPerson, useAskSessionAgain, useSession } from "./session";
import type { ShellRead } from "./shell-read";

/** What the Inbox's number is made of. */
export interface InboxCount {
  readonly waiting: number;
  readonly unread: number;
}

/**
 * What waits on the reader and the unread threads, from the server's counts, as upstream's
 * `useInboxCount` adds them. Only a person has them, so a machine gets no count. It gives no count
 * until every read has answered, so a failed read never leaves another count in its place.
 */
export function useInboxCount(): ShellRead<InboxCount> {
  const session = useSession();
  const human = isPerson(session);
  const asks = useQuery({ ...asksWaitingCountQuery(), enabled: human });
  const credentials = useQuery(credentialPendingQuery());
  const replies = useQuery({ ...myRepliesCountQuery(), enabled: human });
  const askSessionAgain = useAskSessionAgain();
  // With no secrets broker the list is held, never asked again, so a Retry leaves it alone.
  const reads = [
    human ? asks : undefined,
    credentials.data === null ? undefined : credentials,
    human ? replies : undefined,
  ];
  const fault = useReadFailure(...reads);
  const unanswered = reads.some((read) => read !== undefined && read.data === undefined);
  if (session.state !== "ready" || unanswered || asks.data === undefined) {
    if (fault?.retry === undefined) return { data: undefined, fault };
    // The count is made with the session, so its Retry asks the session again too.
    const retry = () => {
      askSessionAgain();
      fault.retry();
    };
    return { data: undefined, fault: { retrying: fault.retrying, retry } };
  }
  const waiting = inboxNumber(asks.data, credentials.data?.pending ?? [], 0);
  return { data: { waiting, unread: replies.data ?? 0 }, fault: undefined };
}
