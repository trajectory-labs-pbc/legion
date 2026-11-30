import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import type { ComponentProps, ReactNode } from "react";

import { MarkdownBody } from "@/upstream/widgets/markdown-body";

type BodyProps = ComponentProps<typeof MarkdownBody>;

interface MarkdownProps
  extends Pick<
    BodyProps,
    "markdown" | "referenceText" | "source" | "tree" | "surface" | "softBreaks"
  > {
  /** `reading` is the reading recipe (TY9); `compact` keeps the size of the text around it, as in a
   *  card or a chat turn. */
  size?: "reading" | "compact";
  className?: string;
}

/** Markdown drawn by upstream's engine (references, pictures, long text off the main thread), in
 *  the fork's typography (`src/markdown.css`). */
export function Markdown({ size = "compact", className, ...body }: MarkdownProps): ReactNode {
  return (
    <div
      className={cn(
        "tl-markdown",
        size === "reading" && textVariants({ size: "reading" }),
        className
      )}
      data-size={size}
    >
      <MarkdownBody {...body} />
    </div>
  );
}
