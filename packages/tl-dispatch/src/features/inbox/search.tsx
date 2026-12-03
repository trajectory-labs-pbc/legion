import type { ReactNode } from "react";

import { SEARCH_QUERY_MAX, searchText } from "@/data/inbox/empty-list";
import type { InboxListAddress } from "@/data/inbox/list";
import { useInboxFilter } from "@/navigation/hooks";
import { SearchBox } from "@/parts/search-box";

/**
 * The Inbox's search box, which writes `?q=` cut to upstream's limit. Below 768 px the header
 * gives it a full-width line of its own; the box stays the same element, so it keeps the focus.
 */
export function InboxSearch({
  address,
  onLeave,
}: {
  address: InboxListAddress;
  /** Escape in an empty box: back to the list. */
  onLeave: () => void;
}): ReactNode {
  const filter = useInboxFilter();
  return (
    <SearchBox
      className="w-full md:w-64"
      label="Search asks"
      onLeave={onLeave}
      onType={(typed) => {
        // A key that leaves the cut text as it was writes nothing (INB-71).
        const q = searchText(typed);
        if (q !== address.q) filter({ ...address, q });
      }}
      placeholder="Issue, title, question or author"
      text={address.q ?? ""}
      title={`At most ${SEARCH_QUERY_MAX} characters`}
    />
  );
}
