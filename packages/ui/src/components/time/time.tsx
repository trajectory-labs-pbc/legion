import type { ComponentProps } from "react";

import {
  formatAge,
  formatAgeWords,
  formatInstant,
  isInstant,
  NO_INSTANT,
} from "#registry/legion/lib/format";
import { textVariants } from "#registry/legion/lib/typography";
import { cn } from "#registry/legion/lib/utils";

const TIME = cn(textVariants({ size: "caption", tone: "muted" }), "shrink-0 tabular-nums");

/** It does not tick: the caller renders it again with a later `now`. */
function Time({
  className,
  value,
  now,
  ...props
}: Omit<ComponentProps<"time">, "aria-label" | "children" | "dateTime" | "title"> & {
  value: Date;
  now: Date;
}) {
  const classes = cn(TIME, className);
  if (!isInstant(value)) {
    return (
      <span data-slot="time" className={classes}>
        {NO_INSTANT}
      </span>
    );
  }
  return (
    <time
      data-slot="time"
      dateTime={value.toISOString()}
      title={formatInstant(value)}
      className={classes}
      {...props}
    >
      {/* The time role takes no aria-label, so the words are hidden text. */}
      <span aria-hidden>{formatAge(value, now)}</span>
      <span className="sr-only">{formatAgeWords(value, now)}</span>
    </time>
  );
}

export { Time };
