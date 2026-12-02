import { Input } from "@legion/ui/components/input";
import { type ReactNode, type RefObject, useRef } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { SEARCH_BOX } from "@/commands/search-box";
import { useRegisterCommands } from "@/commands/use-register-commands";

const useSearchBoxActions = defineActions(
  appCatalog,
  "search-box",
  ({
    box,
    text,
    onType,
    onLeave,
  }: {
    box: RefObject<HTMLInputElement | null>;
    text: string;
    onType: (typed: string) => void;
    onLeave: () => void;
  }) => ({
    // Escape first clears the text, then leaves the box (R9).
    "leave-search": {
      when: () => box.current !== null && document.activeElement === box.current,
      run: () => (text === "" ? onLeave() : onType("")),
    },
  })
);

/**
 * A list's search box: `/` moves the focus to it, and Escape in it clears the text, then calls
 * `onLeave`. `text` is what the list is searched by; `onType` gets each change as typed.
 */
export function SearchBox({
  text,
  onType,
  onLeave,
  label,
  placeholder,
  title,
  className,
}: {
  text: string;
  onType: (typed: string) => void;
  onLeave: () => void;
  label: string;
  placeholder: string;
  title?: string;
  className?: string;
}): ReactNode {
  const box = useRef<HTMLInputElement>(null);
  useRegisterCommands(
    appCatalog,
    "search-box",
    useSearchBoxActions({ box, text, onType, onLeave })
  );
  return (
    <Input
      aria-label={label}
      {...{ [SEARCH_BOX]: "" }}
      className={className}
      onChange={(event) => onType(event.target.value)}
      placeholder={placeholder}
      ref={box}
      title={title}
      type="search"
      value={text}
    />
  );
}
