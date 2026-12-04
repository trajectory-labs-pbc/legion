import type { ReactNode } from "react";
import { RemoveIcon } from "#registry/legion/lib/icons";

import { textVariants } from "#registry/legion/lib/typography";
import { cn, isDrawn } from "#registry/legion/lib/utils";
import { Button } from "#registry/legion/ui/button";

/** One set filter as a chip that reads `field | operator | values | ×` (LR9): "is" for one
 *  value, "is any of" for more. */
function FilterChip({
  field,
  values,
  onRemove,
}: {
  field: string;
  values: readonly string[];
  onRemove: () => void;
}) {
  const operator = values.length > 1 ? "is any of" : "is";
  const value = values.join(", ");
  return (
    <span
      className={cn(
        textVariants({ size: "caption" }),
        "inline-flex h-6 min-w-0 max-w-full items-center divide-x divide-border rounded-badge border border-border"
      )}
      data-slot="filter-chip"
    >
      <span className="shrink-0 px-2 text-muted-foreground">{field}</span>
      <span className="shrink-0 px-2 text-muted-foreground">{operator}</span>
      <span
        className={cn(textVariants({ size: "caption", weight: "medium" }), "min-w-0 truncate px-2")}
      >
        {value}
      </span>
      <Button
        aria-label={`Remove the filter ${field} ${operator} ${value}`}
        className="h-full shrink-0 rounded-l-none rounded-r-badge text-muted-foreground"
        onClick={onRemove}
        size="icon-xs"
        type="button"
        variant="ghost"
      >
        <RemoveIcon aria-hidden />
      </Button>
    </span>
  );
}

/** The filter row under a view's header: its children (the search box, the Filter button, the
 *  chips, Clear filters), then `end` at the right. */
function FilterChips({ children, end }: { children?: ReactNode; end?: ReactNode }) {
  return (
    <div
      className="flex min-h-bar shrink-0 flex-wrap items-center gap-2 border-b border-border px-3 py-2"
      data-slot="filter-chips"
    >
      {children}
      {isDrawn(end) ? <div className="ml-auto flex shrink-0 items-center gap-2">{end}</div> : null}
    </div>
  );
}

export { FilterChip, FilterChips };
