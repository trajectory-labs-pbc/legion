import { cn } from "cn";
import type { ComponentProps } from "react";

import { textVariants } from "#registry/legion/lib/typography";
import { Button } from "#registry/legion/ui/button";

/** A heading the outline lists: `id` names it to `onPick` and `current`. */
interface OutlineItem {
  readonly id: string;
  readonly label: string;
  readonly level: 2 | 3;
}

/** A long text's headings beside it, under "On this page" (IV2): a level-3 heading is set in
 *  under its section, and the section in view (`current`) is in the foreground. A click asks for
 *  its heading. */
function Outline({
  items,
  current,
  onPick,
  className,
  ...props
}: Omit<ComponentProps<"nav">, "children"> & {
  items: readonly OutlineItem[];
  current?: string;
  onPick: (id: string) => void;
}) {
  return (
    <nav
      aria-label="Outline"
      className={cn("flex flex-col gap-1", className)}
      data-slot="outline"
      {...props}
    >
      <span className={cn(textVariants({ size: "caption", tone: "muted" }), "px-2 pb-1")}>
        On this page
      </span>
      {items.map((item) => {
        const here = item.id === current;
        return (
          <Button
            aria-current={here ? "location" : undefined}
            className={cn(
              "justify-start",
              item.level === 3 && "ps-6",
              !here && "font-normal text-muted-foreground"
            )}
            key={item.id}
            onClick={() => onPick(item.id)}
            size="sm"
            variant="ghost"
          >
            <span className="min-w-0 truncate">{item.label}</span>
          </Button>
        );
      })}
    </nav>
  );
}

export { Outline, type OutlineItem };
