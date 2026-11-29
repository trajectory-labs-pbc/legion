import type { ReactNode } from "react";

import { useFrameCoalesced } from "@/data/agent-conversation";
import { Markdown } from "@/parts/markdown";

/**
 * A turn's text, or its reasoning, as Markdown, as upstream's thread draws it (LV-26): a single
 * newline is a line break, since a model puts its lines on lines rather than wrapping a paragraph,
 * and the streamed text is read once per animation frame, so a turn that grows by many deltas
 * between two paints is parsed once for them.
 */
export function TurnMarkdown({
  text,
  surface,
}: {
  text: string;
  surface: "agent-turn-text" | "agent-turn-reasoning";
}): ReactNode {
  return <Markdown markdown={useFrameCoalesced(text)} softBreaks="line" surface={surface} />;
}
