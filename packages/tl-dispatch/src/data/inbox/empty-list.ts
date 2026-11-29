import { awaitsDecision, type CredentialRequests, capSearchQuery } from "@/upstream/logic/inbox";

export {
  capSearchQuery,
  type InboxRoute,
  isOwnList,
  SEARCH_QUERY_MAX,
} from "@/upstream/logic/inbox";

/** The words the search box narrows the list by, as upstream reads `?q=`. Upstream's
 *  `searchWords`, copied (copies.json): its module would bring the Agents filters into the entry. */
export const searchWordsOf = (q: string | undefined): readonly string[] =>
  capSearchQuery(q ?? "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

/**
 * Whether the credential requests keep the list from saying it is empty: while they load, after
 * they fail, or while one waits on a decision. An expired request waits on nobody (INB-34). It
 * reads what upstream's section reads (`credentialRequestsOf`), so the two cannot disagree.
 */
export function credentialsHoldEmptyList({ status, requests }: CredentialRequests): boolean {
  return status !== "listed" || requests.some(awaitsDecision);
}
