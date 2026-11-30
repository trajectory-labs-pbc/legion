import { cn } from "@legion/ui/lib/utils";
import { type ComponentProps, type ReactNode, useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { MarkdownBody } from "@/upstream/widgets/markdown-body";
import { CodeBar, type CodeHost, codeHosts, sameHosts } from "./code-blocks";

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
  /** Hears each paint of the body, with the element it painted into, such as for a page's outline
   *  of its headings. */
  onPainted?: (body: HTMLElement) => void;
}

const loadHighlighter = () => import("./highlight");

/** Each block's key, which stays with its element for as long as the element is painted. */
const keys = new WeakMap<HTMLElement, string>();
let made = 0;
const keyOf = (host: HTMLElement): string => {
  const known = keys.get(host);
  if (known !== undefined) return known;
  made += 1;
  const key = String(made);
  keys.set(host, key);
  return key;
};

/** Highlights each block that names a language and has not been highlighted since it was painted. */
function highlightBlocks(blocks: readonly CodeHost[]): void {
  const named = blocks.filter((block) => block.language !== undefined);
  if (named.length === 0) return;
  void loadHighlighter().then(({ highlight }) => {
    for (const { code, language } of named) {
      if (language === undefined || !code.isConnected || code.dataset.highlighted !== undefined) {
        continue;
      }
      code.dataset.highlighted = highlight(code, language) ? language : "";
    }
  });
}

/** Markdown drawn by upstream's engine (references, pictures, long text off the main thread), in
 *  the UI package's Markdown typography (`legion-markdown`) and the fork's additions for
 *  upstream's body (`src/markdown.css`). Each code block gets a bar with its language and a copy
 *  of its code, and its code is highlighted when its fence names a language. */
export function Markdown({
  size = "compact",
  className,
  onPainted,
  ...body
}: MarkdownProps): ReactNode {
  const root = useRef<HTMLDivElement | null>(null);
  const [blocks, setBlocks] = useState<readonly CodeHost[]>([]);
  const painted = useRef(onPainted);
  painted.current = onPainted;
  const find = useCallback((element: HTMLElement) => {
    const found = codeHosts(element);
    setBlocks((before) => (sameHosts(before, found) ? before : found));
    highlightBlocks(found);
    painted.current?.(element);
  }, []);
  // A stored text is painted in the commit that mounts it, before this element's ref is set, so
  // the ref finds that paint's blocks; every later paint calls `onRendered`.
  const attach = useCallback(
    (element: HTMLDivElement | null) => {
      root.current = element;
      if (element !== null) find(element);
    },
    [find]
  );
  const rendered = () => {
    if (root.current !== null) find(root.current);
  };
  return (
    <div className={cn("tl-markdown legion-markdown", className)} data-size={size} ref={attach}>
      <MarkdownBody {...body} onRendered={rendered} />
      {blocks.map(({ host, language, text }) =>
        createPortal(<CodeBar language={language} text={text} />, host, keyOf(host))
      )}
    </div>
  );
}
