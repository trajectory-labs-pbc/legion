/** One section of a document: the text from one second-level heading to the next. */
export interface DocumentSection {
  /** The section's heading, or undefined for the text before the first one. */
  readonly heading: string | undefined;
  readonly markdown: string;
}

const FENCE = /^\s{0,3}(```|~~~)/;
const SECTION_HEADING = /^##\s+(.+?)\s*#*\s*$/;
const TITLE_HEADING = /^\s{0,3}#\s+(.+?)\s*#*\s*$/;

/** The words of a heading as a reader compares them: spaces run together, case aside. */
const words = (text: string) => text.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * The Markdown without its opening `# heading` when that heading is the record's title, which
 * the page already prints above the text; any other first heading stays.
 */
export function withoutTitle(markdown: string, title: string): string {
  const lines = markdown.split("\n");
  const first = lines.findIndex((line) => line.trim() !== "");
  const heading = first === -1 ? null : TITLE_HEADING.exec(lines[first] ?? "");
  if (heading === null || words(heading[1] ?? "") !== words(title)) return markdown;
  return lines.slice(first + 1).join("\n");
}

/**
 * A document's Markdown cut at each `##` heading outside a code fence, so the read view can place
 * each open ask after the section it quotes and the outline can scroll to each section.
 */
export function documentSections(markdown: string): DocumentSection[] {
  const sections: { heading: string | undefined; lines: string[] }[] = [
    { heading: undefined, lines: [] },
  ];
  let fenced = false;
  for (const line of markdown.split("\n")) {
    if (FENCE.test(line)) fenced = !fenced;
    const heading = fenced ? null : SECTION_HEADING.exec(line);
    if (heading !== null) sections.push({ heading: heading[1], lines: [] });
    sections.at(-1)?.lines.push(line);
  }
  return sections
    .map(({ heading, lines }) => ({ heading, markdown: lines.join("\n").trim() }))
    .filter((section) => section.markdown !== "");
}

/** The index of the section whose text holds `quote`, or -1 when none does. */
export function sectionOf(sections: readonly DocumentSection[], quote: string | undefined): number {
  if (quote === undefined || quote.trim() === "") return -1;
  return sections.findIndex((section) => section.markdown.includes(quote));
}
