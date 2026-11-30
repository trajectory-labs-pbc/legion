import { cn } from "cn";
import type { ComponentProps } from "react";

import { textVariants } from "#registry/legion/lib/typography";

/** A block of code or of a tool's raw text: monospaced on the muted fill, in the text's colour. A
 *  `CodeBlockBar` in it is its first row. */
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
        "relative min-w-0 overflow-hidden rounded-md bg-muted text-foreground",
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

/** A code block's bar, a row of its own over the code with a line under it, so it never covers
 *  the code: its language as a muted caption at its start, its actions (a `CopyButton`) at its
 *  end. */
function CodeBlockBar({
  language,
  className,
  children,
  ...props
}: ComponentProps<"div"> & { language?: string }) {
  return (
    <div
      data-slot="code-block-bar"
      className={cn(
        "flex items-center justify-between gap-2 border-b border-border py-0.5 ps-3 pe-1 select-none",
        className
      )}
      {...props}
    >
      {language === undefined ? null : (
        <span
          data-slot="code-block-language"
          className={textVariants({ size: "caption", tone: "muted" })}
        >
          {language}
        </span>
      )}
      <div className="ms-auto flex items-center gap-1">{children}</div>
    </div>
  );
}

export { CodeBlock, CodeBlockBar, CodeBlockContent };
