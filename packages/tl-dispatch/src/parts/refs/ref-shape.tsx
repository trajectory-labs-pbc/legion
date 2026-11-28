import { cn } from "@legion/ui/lib/utils";
import type { ReactElement, ReactNode } from "react";

/** `inline` in text and rows; `chip` in a properties panel or a header. */
export type RefVariant = "inline" | "chip";

/** What every ref of this part takes beside its record. */
export interface RefProps {
  variant?: RefVariant;
  /**
   * Draw the words with no link and no preview. A ref in a list row's title is plain: the row's
   * content is already the link, and a link inside a link is invalid HTML. A ref in the row's
   * `end` stays a link: it sits above the row's click area and opens its own record.
   */
  plain?: boolean;
  className?: string;
}

/** What a ref's link element is given: its shape, its content and the kind it names. */
export interface RefAnchor {
  className: string;
  children: ReactNode;
  "data-ref": string;
}

const SHAPE: Record<RefVariant, string> = {
  inline: "inline-flex max-w-full min-w-0 items-center gap-1.5 align-bottom",
  // A chip that starts a value pulls left by its padding, so its face sits on the text's edge.
  chip: "inline-flex h-6 max-w-full min-w-0 items-center gap-1.5 rounded-md px-1.5 first:-ml-1.5",
};

const HOVER: Record<RefVariant, string> = {
  inline: "hover:underline hover:underline-offset-2",
  chip: "hover:bg-secondary",
};

/** Above a list row's click area, with the focus outline of every control. */
const ANCHOR =
  "relative outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/**
 * A ref's one drawing: its glyph or avatar, then its words, in the variant's shape. `link` draws
 * the record's link around them; a plain ref, or a record with no link, draws a span.
 */
export function RefShape({
  kind,
  variant = "inline",
  plain = false,
  className,
  link,
  leading,
  children,
}: RefProps & {
  kind: string;
  link: ((anchor: RefAnchor) => ReactElement) | undefined;
  leading?: ReactNode;
  children: ReactNode;
}): ReactNode {
  const content = (
    <>
      {leading}
      {children}
    </>
  );
  if (plain || link === undefined) {
    return (
      <span className={cn(SHAPE[variant], className)} data-ref={kind}>
        {content}
      </span>
    );
  }
  return link({
    className: cn(SHAPE[variant], HOVER[variant], ANCHOR, className),
    children: content,
    "data-ref": kind,
  });
}

/** A record's words: they truncate, and a key is muted in tabular figures. */
export function RefKey({ children }: { children: ReactNode }): ReactNode {
  return <span className="shrink-0 text-muted-foreground tabular-nums">{children}</span>;
}

export function RefWords({ children }: { children: ReactNode }): ReactNode {
  return <span className="min-w-0 truncate">{children}</span>;
}
