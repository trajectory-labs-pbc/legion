import { useSession } from "@/data/session";
import type { IssueDetails } from "@/upstream/contract";
import { ASK_URGENCIES_ASCENDING, askUrgency } from "@/upstream/logic/issue";
import { actorName } from "@/upstream/logic/issues";
import { compareTimestamps } from "@/upstream/logic/timestamps";

export type OpenAsk = NonNullable<IssueDetails["open_asks"]>[number];

const urgencyOf = (ask: OpenAsk) => ASK_URGENCIES_ASCENDING.indexOf(askUrgency(ask.urgency));

/** The issue's open questions that wait on `viewer`, the most urgent first, then the oldest. */
export function questionsFor(
  asks: readonly OpenAsk[] | null | undefined,
  viewer: string | undefined
): readonly OpenAsk[] {
  if (viewer === undefined) return [];
  return (asks ?? [])
    .filter((ask) => ask.waiting_on === "human" && ask.waiting_on_person === viewer)
    .sort((a, b) => urgencyOf(b) - urgencyOf(a) || compareTimestamps(a.created_at, b.created_at));
}

/** The issue's open questions that wait on the person signed in. */
export function useReaderQuestions(issue: Pick<IssueDetails, "open_asks">): readonly OpenAsk[] {
  const session = useSession();
  return questionsFor(issue.open_asks, session.state === "ready" ? session.data.login : undefined);
}

/** Who asks, as every list of the app names them. */
export const askerOf = (ask: OpenAsk): string => actorName(ask.author);
