import { InputGroup, InputGroupAddon, InputGroupInput } from "@legion/ui/components/input-group";
import { SearchIcon } from "lucide-react";
import { type ReactNode, useRef } from "react";

import { usePageSearchBox } from "@/commands/page-search";

/**
 * A header's search box: what is typed narrows the page's list, and its hover names the fields it
 * finds a record by. Each keystroke goes to `onChange`. `/` focuses it, as the page's search box.
 */
export function SearchBox({
  label,
  fields,
  value,
  onChange,
}: {
  /** The box's name, for a screen reader: "Search agents". */
  label: string;
  /** What the box finds a record by, on hover. */
  fields: string;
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
        aria-label={label}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search"
        ref={ref}
        title={fields}
        type="search"
        value={value}
      />
    </InputGroup>
  );
}
