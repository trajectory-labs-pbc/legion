/** One section of a document: the text from one second-level heading to the next. */
export interface DocumentSection {
  /** The section's heading, or undefined for the text before the first one. */
  readonly heading: string | undefined;
  readonly markdown: string;
}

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

/** The index of the section whose text holds `quote`, or -1 when none does. */
export function sectionOf(sections: readonly DocumentSection[], quote: string | undefined): number {
  if (quote === undefined || quote.trim() === "") return -1;
  return sections.findIndex((section) => section.markdown.includes(quote));
}
