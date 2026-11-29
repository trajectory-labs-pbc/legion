// What one search hit's row reads, from upstream's `ResultOption` and `AskHitStatus` (copies.json
// pins both files). Only the palette's rows read it, so it stays out of the entry.
import type { SearchAsk, SearchResult } from "@/upstream/contract";
import {
  kindLabel,
  nodeRouteFromHref,
  postDeletion,
  referenceTriggerProps,
  searchResultKind,
  snippetSegments,
  textHead,
  textSourceKind,
  textSourceOf,
  treeHead,
} from "@/upstream/logic/search";

export { actorActText, type TextSource } from "@/upstream/logic/search";

/** How much of an ask's answer a hit carries: its row truncates the rest, and a screen reader
 *  would otherwise read an answer of up to 1 MiB as the row's name. */
export const ANSWER_PREVIEW_CHARS = 280;

/** A hit as its row draws it. */
export function hitOf(result: SearchResult) {
  const kind = searchResultKind(result.kind);
  const route = nodeRouteFromHref(result.href);
  return {
    /** The kind it was indexed under; one this build has no word for keeps its own. */
    kind,
    kindText: kind === undefined ? result.kind : kindLabel(kind),
    /** The snippet as plain text, for where no reading of it came. */
    snippet: snippetSegments(result.snippet)
      .map((segment) => segment.text)
      .join(""),
    /** The record the hit is, which a `#id` in its text resolves against. */
    record: textSourceOf(
      textSourceKind(result.kind),
      result.id,
      result.owner.kind === "issue" ? result.owner.key : undefined
    ),
    deleted: postDeletion(result),
    /** The row's preview trigger: hovering it shows the record. */
    trigger: route === undefined ? undefined : referenceTriggerProps(route),
  };
}

/** An ask hit's state, in words. */
export function askStateText(ask: SearchAsk): string {
  if (ask.state === "open") return "Open";
  if (ask.state === "answered") return "Answered";
  return ask.answer === undefined ? "Closed, no answer" : "Closed after an answer";
}

/** The start of an ask hit's latest answer, cut at a word, or none where it has no text. */
export function answerHeadOf(ask: SearchAsk) {
  const answer = ask.state === "open" ? undefined : ask.answer;
  if (answer === undefined || answer.text === null || answer.text === "") return undefined;
  return {
    markdown: textHead(answer.text, ANSWER_PREVIEW_CHARS),
    tree:
      answer.text_tree === undefined ? undefined : treeHead(answer.text_tree, ANSWER_PREVIEW_CHARS),
  };
}
