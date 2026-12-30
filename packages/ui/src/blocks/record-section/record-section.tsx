import { type ReactNode, useId } from "react";

import { cn, isDrawn } from "#registry/legion/lib/utils";
import { Heading, HeadingSection } from "#registry/legion/ui/heading";

/** One group of a record's body, under its name: at the name's right what sums the group up
 *  (`meta`), and at the row's end its controls (`end`). Groups stand 32 px apart with no line and
 *  no card, so the space and the names alone make the page's order. `id` is what a link lands on. */
function RecordSection({
  id,
  title,
  meta,
  end,
  className,
  children,
}: {
  id?: string;
  title: ReactNode;
  meta?: ReactNode;
  end?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={cn("scroll-mt-4 not-first:mt-8", className)}
      data-slot="record-section"
      id={id}
    >
      <div className="flex min-h-control-sm min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <Heading id={titleId} size="group">
          {title}
        </Heading>
        {meta}
        {isDrawn(end) ? <div className="ml-auto flex items-center gap-1">{end}</div> : null}
      </div>
      <div className="mt-2">
        <HeadingSection>{children}</HeadingSection>
      </div>
    </section>
  );
}

export { RecordSection };
