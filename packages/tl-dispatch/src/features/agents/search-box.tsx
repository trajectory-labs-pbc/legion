import { InputGroup, InputGroupAddon, InputGroupInput } from "@legion/ui/components/input-group";
import { SearchIcon } from "lucide-react";
import { type ReactNode, useRef } from "react";

import { usePageSearchBox } from "@/commands/page-search";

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
  const ref = useRef<HTMLInputElement>(null);
  usePageSearchBox(ref);
  return (
    <InputGroup className="w-48 max-md:w-32">
      <InputGroupAddon>
        <SearchIcon aria-hidden />
      </InputGroupAddon>
      <InputGroupInput
        aria-label="Search agents"
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search"
        ref={ref}
        title={FIELDS}
        type="search"
        value={value}
      />
    </InputGroup>
  );
}
