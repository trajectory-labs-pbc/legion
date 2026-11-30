import { CodeBlockBar } from "@legion/ui/components/code-block";
import { CopyButton } from "@legion/ui/components/copy-button";
import type { ReactNode } from "react";

import { LabelTooltip } from "@/commands/hotkey-tooltip";
import { useNotices } from "@/stores/notices";

/** A code block the engine painted: the element its bar is drawn into, its code, and the language
 *  its fence names. */
export interface CodeHost {
  readonly host: HTMLElement;
  readonly code: HTMLElement;
  readonly language: string | undefined;
  /** The code's text when it was found, which its copy puts on the clipboard. */
  readonly text: string;
}

const HOST = "data-code-bar";

/**
 * Each code block in a painted body, with an element at its start for its bar. A paint that keeps
 * a block keeps its element, which is found again; a paint that replaces the block gets a new one.
 * A Mermaid fence is a diagram, so it has no bar.
 */
export function codeHosts(body: HTMLElement): CodeHost[] {
  return [...body.querySelectorAll("pre")].flatMap((pre) => {
    const language = pre.dataset.language || undefined;
    if (language === "mermaid" || pre.closest(".dispatch-mermaid") !== null) return [];
    const code = pre.querySelector(":scope > code");
    if (!(code instanceof HTMLElement)) return [];
    const kept = pre.querySelector(`:scope > [${HOST}]`);
    const host = kept instanceof HTMLElement ? kept : document.createElement("span");
    if (host !== kept) {
      host.setAttribute(HOST, "");
      pre.prepend(host);
    }
    return [{ host, code, language, text: code.textContent ?? "" }];
  });
}

/** Whether two finds hold the same blocks, with the same language and text, so nothing redraws. */
export function sameHosts(a: readonly CodeHost[], b: readonly CodeHost[]): boolean {
  return (
    a.length === b.length &&
    a.every((one, at) => {
      const other = b.at(at);
      return (
        other !== undefined &&
        one.host === other.host &&
        one.language === other.language &&
        one.text === other.text
      );
    })
  );
}

/** A code block's bar: its language and a copy of its code, which a toast confirms (KB5). */
export function CodeBar({ language, text }: Pick<CodeHost, "language" | "text">): ReactNode {
  const copied = (took: boolean) => {
    const say = useNotices.getState().say;
    if (took) say("Copied code");
    else say("Could not copy. Select the text and copy it.", true);
  };
  return (
    <CodeBlockBar language={language}>
      <LabelTooltip label="Copy">
        <CopyButton label="Copy code" onCopied={copied} text={text} />
      </LabelTooltip>
    </CodeBlockBar>
  );
}
