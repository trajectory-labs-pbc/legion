/** A pick from the reference picker as the draft holds it: the words the box shows (`@Planner`)
 *  and the Markdown a send writes in their place (`[@Planner](dispatch://agent/…)`). */
export interface DraftPick {
  readonly shown: string;
  readonly written: string;
}

interface Span {
  readonly pick: DraftPick;
  readonly start: number;
  readonly end: number;
}

/** Where each pick's words stand in `draft`: each pick claims the first stretch of its words no
 *  earlier pick claimed. A pick whose words the person edited away stands nowhere. */
function spans(draft: string, picks: readonly DraftPick[]): Span[] {
  const found: Span[] = [];
  for (const pick of picks) {
    let from = 0;
    for (;;) {
      const start = draft.indexOf(pick.shown, from);
      if (start < 0) break;
      const end = start + pick.shown.length;
      if (!found.some((span) => start < span.end && span.start < end)) {
        found.push({ pick, start, end });
        break;
      }
      from = start + 1;
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

/** The picks whose words still stand in `draft`. */
export function keptPicks(draft: string, picks: readonly DraftPick[]): DraftPick[] {
  const standing = new Set(spans(draft, picks).map((span) => span.pick));
  return picks.filter((pick) => standing.has(pick));
}

/** `draft` with each pick's words blanked out at the same length, for the picker to read: it
 *  never opens over a mention it has written, as it never opens inside a written link. */
export function maskedPicks(draft: string, picks: readonly DraftPick[]): string {
  let masked = draft;
  for (const span of spans(draft, picks)) {
    masked =
      masked.slice(0, span.start) + "_".repeat(span.end - span.start) + masked.slice(span.end);
  }
  return masked;
}

/** `draft` as a send writes it: each pick's words replaced by its Markdown. */
export function writtenPicks(draft: string, picks: readonly DraftPick[]): string {
  let written = "";
  let at = 0;
  for (const span of spans(draft, picks)) {
    written += draft.slice(at, span.start) + span.pick.written;
    at = span.end;
  }
  return written + draft.slice(at);
}
