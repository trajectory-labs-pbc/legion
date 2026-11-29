import type { ReactNode } from "react";

import { SearchBox } from "@/parts/filter-menu";

/** What the search box finds an agent by, as upstream's says. */
const FIELDS = "Title, directory, machine, session or open issue";

/**
 * The Agents header's search box, upstream's `?q=`: the list keeps the agents that hold every
 * word typed in one of the fields it names. Each keystroke writes the address over itself. `/`
 * focuses it, as upstream's Agents page does.
 */
export function AgentsSearchBox({
  value,
  onChange,
}: {
  value: string;
  onChange: (search: string) => void;
}): ReactNode {
  return <SearchBox fields={FIELDS} label="Search agents" onChange={onChange} value={value} />;
}
