import type { CredentialPendingResponse } from "@/upstream/contract";
import { awaitsDecision, capSearchQuery, searchWords } from "@/upstream/logic/inbox";
import type { Read } from "../read";
import { credentialRequestsOf } from "./reads";

export { type InboxRoute, isOwnList } from "@/upstream/logic/inbox";

/** The words the search box narrows the list by, as upstream reads `?q=`. */
export const searchWordsOf = (q: string | undefined): readonly string[] =>
  searchWords(capSearchQuery(q ?? ""));

/**
 * Whether the credential requests keep the list from saying it is empty: while they load, after
 * they fail, or while one waits on a decision. An expired request waits on nobody (INB-34). It
 * reads them as upstream's section does, so the two cannot disagree.
 */
export function credentialsHoldEmptyList(read: Read<CredentialPendingResponse | null>): boolean {
  const { status, requests } = credentialRequestsOf(read);
  return status !== "listed" || requests.some(awaitsDecision);
}
