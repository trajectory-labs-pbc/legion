import { Button, type ButtonProps } from "@legion/ui/components/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@legion/ui/components/input-group";
import { type LucideIcon, SearchIcon, XIcon } from "lucide-react";
import {
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useRef,
  useState,
} from "react";

import { usePageSearchBox } from "@/commands/page-search";
import { MD_VIEWPORT_QUERY, useMediaQuery } from "@/upstream/shell";

/**
 * A control at a header's right (FR3, TY1): a 28 px ghost button, its glyph then its words. Below
 * 768 px the words would take the title's room, so the glyph alone shows in a 28 px square and the
 * words name it to a screen reader; or `short`, a phone form of the words for a control that needs
 * one to be read ("4 weeks"). Under a finger its 44 px is a box drawn round it (`data-hit-area`).
 * `render` makes it a menu's trigger or a link.
 */
export function HeaderButton({
  icon: Icon,
  label,
  short,
  variant = "ghost",
  ...props
}: Omit<ButtonProps, "children" | "size"> & {
  icon: LucideIcon;
  label: string;
  short?: string;
}): ReactNode {
  const wide = useMediaQuery(MD_VIEWPORT_QUERY);
  if (!wide && short === undefined) {
    return (
      <Button data-hit-area size="icon-sm" variant={variant} {...props}>
        <Icon aria-hidden />
        <span className="sr-only">{label}</span>
      </Button>
    );
  }
  return (
    <Button data-hit-area size="sm" variant={variant} {...props}>
      <Icon aria-hidden data-icon="inline-start" />
      {wide ? (
        label
      ) : (
        <>
          <span className="sr-only">{label}</span>
          <span aria-hidden="true">{short}</span>
        </>
      )}
    </Button>
  );
}

interface HeaderSearchProps {
  /** The field's name, such as "Search agents". */
  label: string;
  placeholder: string;
  /** What the field finds a row by, in its tooltip. */
  title?: string;
  value: string;
  onChange: (value: string) => void;
}

/** The field itself, 28 px (TY1), and the page's search box, which `/` focuses. */
function SearchField({
  label,
  placeholder,
  title,
  value,
  onChange,
  className,
  onBlur,
  onKeyDown,
  autoFocus,
}: HeaderSearchProps & {
  className?: string;
  onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  autoFocus?: boolean;
}): ReactNode {
  const ref = useRef<HTMLInputElement>(null);
  usePageSearchBox(ref);
  return (
    <InputGroup className={className} size="sm">
      <InputGroupAddon>
        <SearchIcon aria-hidden />
      </InputGroupAddon>
      <InputGroupInput
        aria-label={label}
        // Opened from its glyph on a phone, the field takes the focus it was opened for.
        autoFocus={autoFocus}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        ref={ref}
        title={title}
        type="search"
        value={value}
      />
    </InputGroup>
  );
}

/** No element: the glyph is not the page's search box while the field it opened shows. */
const NO_ELEMENT: RefObject<HTMLElement | null> = { current: null };

/**
 * The glyph a phone's header search waits behind, filled while the field holds words. While the
 * field waits, the glyph is the page's search box, so `/` opens the field.
 */
function SearchGlyph({
  label,
  open,
  filled,
  onOpen,
  glyphRef,
}: {
  label: string;
  open: boolean;
  filled: boolean;
  onOpen: () => void;
  glyphRef: RefObject<HTMLButtonElement | null>;
}): ReactNode {
  usePageSearchBox(open ? NO_ELEMENT : glyphRef, onOpen);
  return (
    <Button
      aria-expanded={open}
      aria-label={label}
      data-hit-area
      onClick={onOpen}
      ref={glyphRef}
      size="icon-sm"
      variant={filled ? "secondary" : "ghost"}
    >
      <SearchIcon aria-hidden />
    </Button>
  );
}

/**
 * A header's search field (FR3, TY1). From 768 px a 28 px field at the header's right. Below, the
 * title keeps the row: the field waits behind a 28 px ghost glyph, filled while it holds words, and
 * the glyph, or `/`, opens it over the whole header row. Escape, its close button or the focus
 * leaving it closes it again, and its words stay. `wide` gives the field 256 px in place of 192,
 * for a placeholder that names several fields.
 */
export function HeaderSearch({
  wide = false,
  ...props
}: HeaderSearchProps & { wide?: boolean }): ReactNode {
  const fromMd = useMediaQuery(MD_VIEWPORT_QUERY);
  const [open, setOpen] = useState(false);
  const glyph = useRef<HTMLButtonElement>(null);
  const show = useRef(() => setOpen(true)).current;
  if (fromMd) return <SearchField {...props} className={wide ? "w-64" : "w-48"} />;
  const close = (refocus: boolean) => {
    if (refocus) glyph.current?.focus();
    setOpen(false);
  };
  return (
    <>
      <SearchGlyph
        filled={props.value !== ""}
        glyphRef={glyph}
        label={props.label}
        onOpen={show}
        open={open}
      />
      {open ? (
        <div
          className="absolute inset-0 z-10 flex items-center gap-1 bg-card px-gutter"
          data-slot="header-search"
        >
          <SearchField
            {...props}
            autoFocus
            className="flex-1"
            onBlur={(event) => {
              const field = event.currentTarget.closest("[data-slot=header-search]");
              if (field?.contains(event.relatedTarget) !== true) close(false);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              event.preventDefault();
              close(true);
            }}
          />
          <Button
            aria-label="Close search"
            data-hit-area
            onClick={() => close(true)}
            size="icon-sm"
            variant="ghost"
          >
            <XIcon aria-hidden />
          </Button>
        </div>
      ) : null}
    </>
  );
}
