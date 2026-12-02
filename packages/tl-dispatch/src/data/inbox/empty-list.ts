import {
  awaitsDecision,
  type CredentialRequests,
  capSearchQuery,
  searchWords,
} from "@/upstream/logic/inbox";

export { type InboxRoute, isOwnList, SEARCH_QUERY_MAX } from "@/upstream/logic/inbox";

/** The words the search box narrows the list by, as upstream reads `?q=`. */
export const searchWordsOf = (q: string | undefined): readonly string[] =>
  searchWords(capSearchQuery(q ?? ""));

/** The address's search text for what the reader typed: upstream's cut, and none when empty. */
export function searchText(typed: string): string | undefined {
  const capped = capSearchQuery(typed);
  return capped === "" ? undefined : capped;
}

/**
 * Whether the credential requests keep the list from saying it is empty: while they load, after
 * they fail, or while one waits on a decision. An expired request waits on nobody (INB-34). It
 * reads what upstream's section reads (`credentialRequestsOf`), so the two cannot disagree.
 */
export function credentialsHoldEmptyList({ status, requests }: CredentialRequests): boolean {
  return status !== "listed" || requests.some(awaitsDecision);
}
