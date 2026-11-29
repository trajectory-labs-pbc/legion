import { cn } from "cn";
import type { ComponentProps } from "react";

import { textVariants } from "#registry/legion/lib/typography";

/** A block of code or of a tool's raw text: monospaced on the muted fill, in the text's colour. */
function CodeBlock({
  size = "default",
  className,
  ...props
}: ComponentProps<"div"> & { size?: "sm" | "default" }) {
  return (
    <div
      data-slot="code-block"
      data-size={size}
      className={cn(
        textVariants({ size: size === "sm" ? "caption" : "body" }),
        "min-w-0 overflow-hidden rounded-md bg-muted text-foreground",
        className
      )}
      {...props}
    />
  );
}

/** The code itself. It scrolls when it is long or wide; with `wrap`, long lines wrap instead. The
 *  keyboard can reach it to scroll it, and with an `aria-label` it is a region of that name. */
function CodeBlockContent({
  wrap = false,
  className,
  children,
  ...props
}: ComponentProps<"pre"> & { wrap?: boolean }) {
  return (
    <pre
      data-slot="code-block-content"
      role={props["aria-label"] === undefined ? undefined : "region"}
      tabIndex={0}
      className={cn(
        "overflow-auto px-3 py-2 font-mono",
        wrap ? "whitespace-pre-wrap wrap-anywhere" : "whitespace-pre",
        className
      )}
      {...props}
    >
      <code>{children}</code>
    </pre>
  );
}

export { CodeBlock, CodeBlockContent };
