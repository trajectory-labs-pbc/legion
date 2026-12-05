import { useQuery } from "@tanstack/react-query";
import { useNeedsYouCount } from "@/upstream/data-hooks";
import { credentialPendingQuery, inboxQuery, myRepliesCountQuery } from "@/upstream/queries";
import { useReadFailure } from "./read-failure";
import { isPerson, useAskSessionAgain, useSession } from "./session";
import type { ShellRead } from "./shell-read";

export interface InboxCount {
  readonly waiting: number;
  readonly unread: number;
}

/**
 * Gives no count until every read it needs has answered, so a failed read never leaves another
 * count in its place.
 */
export function useInboxCount(): ShellRead<InboxCount> {
  const inbox = useQuery(inboxQuery());
  const session = useSession();
  const human = isPerson(session);
  const credentials = useQuery(credentialPendingQuery());
  const replies = useQuery({ ...myRepliesCountQuery(), enabled: human });
  const waiting = useNeedsYouCount();
  const askSessionAgain = useAskSessionAgain();
  // With no secrets broker the list is held, never asked again, so a Retry leaves it alone.
  const reads = [
    inbox,
    credentials.data === null ? undefined : credentials,
    human ? replies : undefined,
  ];
  const fault = useReadFailure(...reads);
  const unanswered = reads.some((read) => read !== undefined && read.data === undefined);
  if (session.state !== "ready" || unanswered) {
    if (fault?.retry === undefined) return { data: undefined, fault };
    // The count is made with the session, so its Retry asks the session again too.
    const retry = () => {
      askSessionAgain();
      fault.retry();
    };
    return { data: undefined, fault: { retrying: fault.retrying, retry } };
  }
  return { data: { waiting, unread: replies.data ?? 0 }, fault: undefined };
}
