import type { OutlineItem } from "@legion/ui/blocks/outline";
import { Button } from "@legion/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@legion/ui/components/dropdown-menu";
import { recordOutlineElsewhereClass } from "@legion/ui/lib/record-frame";
import { TableOfContentsIcon } from "lucide-react";
import { type ReactNode, type RefObject, useEffect, useState } from "react";

import { LabelTooltip } from "@/commands/hotkey-tooltip";

/** A heading the page painted, as its outline lists it. */
export interface PaintedHeading extends OutlineItem {
  readonly element: HTMLElement;
}

/** A document lists its headings once it has this many; a shorter one reads at a glance. */
export const OUTLINE_LEAST = 3;

/** How far under the body's top edge a heading still counts as the section in view: the 64 px a
 *  picked heading stops at (its scroll margin in the UI package's Markdown rules), and a line more. */
const IN_VIEW_PX = 96;

/**
 * The second- and third-level headings painted in the document's own text, in order, leaving out
 * those in an ask's text. Each keeps the id the engine gave it from its words; a later heading
 * with the same words gets `-2`, `-3`, … so each names one heading.
 */
export function paintedHeadings(article: HTMLElement): PaintedHeading[] {
  const seen = new Map<string, number>();
  return [...article.querySelectorAll(":scope > div > .tl-markdown :is(h2, h3)")].flatMap(
    (element) => {
      if (!(element instanceof HTMLElement)) return [];
      const label = element.textContent?.trim() ?? "";
      const base = element.id === "" ? label.toLowerCase().replace(/\s+/g, "-") : element.id;
      const count = (seen.get(base) ?? 0) + 1;
      seen.set(base, count);
      const id = count === 1 ? base : `${base}-${count}`;
      return [{ element, id, label, level: element.tagName === "H3" ? 3 : 2 }];
    }
  );
}

/** The headings as the outline lists them, which a repaint of the same text keeps. */
export function outlineItems(headings: readonly PaintedHeading[]): OutlineItem[] {
  return headings.map(({ id, label, level }) => ({ id, label, level }));
}

/** Whether two lists name the same headings, so the outline does not redraw. */
export function sameItems(a: readonly OutlineItem[], b: readonly OutlineItem[]): boolean {
  return (
    a.length === b.length &&
    a.every((one, at) => {
      const other = b.at(at);
      return (
        other !== undefined &&
        one.id === other.id &&
        one.label === other.label &&
        one.level === other.level
      );
    })
  );
}

/** Scrolls `article` to the heading `id` names, as it is painted now, and says whether it was
 *  there. A heading is found when it is needed: a repaint replaces the elements. */
export function scrollToHeading(article: HTMLElement | null, id: string): boolean {
  const heading = article === null ? undefined : paintedHeadings(article).find((h) => h.id === id);
  heading?.element.scrollIntoView({ block: "start" });
  return heading !== undefined;
}

/** The id of the section in view: the last heading at or above the body's top edge as it
 *  scrolls, or the first heading before any is. It reads the places at most once a frame. */
export function useHeadingInView(
  article: RefObject<HTMLElement | null>,
  items: readonly OutlineItem[]
): string | undefined {
  const [current, setCurrent] = useState<string>();
  useEffect(() => {
    const text = article.current;
    const body = text?.closest("[data-slot='record-view-body']");
    if (items.length === 0 || text === null || !(body instanceof HTMLElement)) return;
    const read = () => {
      const edge = body.getBoundingClientRect().top + IN_VIEW_PX;
      const headings = paintedHeadings(text);
      const passed = headings.filter(({ element }) => element.getBoundingClientRect().top <= edge);
      setCurrent((passed.at(-1) ?? headings.at(0))?.id);
    };
    // A scroll asks for one read on the next frame, however many scroll events come before it.
    let frame: number | undefined;
    const scrolled = () => {
      frame ??= requestAnimationFrame(() => {
        frame = undefined;
        read();
      });
    };
    read();
    body.addEventListener("scroll", scrolled, { passive: true });
    return () => {
      body.removeEventListener("scroll", scrolled);
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [article, items]);
  return current;
}

/** The outline where it has no room beside the text: a Contents menu in the header, its glyph
 *  alone, so the breadcrumb beside it keeps its words; its tooltip names it. */
export function ContentsMenu({
  headings,
  onPick,
}: {
  headings: readonly OutlineItem[];
  onPick: (id: string) => void;
}): ReactNode {
  return (
    <DropdownMenu>
      <LabelTooltip label="Contents">
        <DropdownMenuTrigger
          render={
            <Button
              aria-label="Contents"
              className={recordOutlineElsewhereClass}
              data-hit-area
              size="icon-sm"
              variant="ghost"
            />
          }
        >
          <TableOfContentsIcon aria-hidden />
        </DropdownMenuTrigger>
      </LabelTooltip>
      <DropdownMenuContent align="end" className="max-w-80 min-w-56">
        {headings.map((heading) => (
          <DropdownMenuItem
            inset={heading.level === 3}
            key={heading.id}
            onClick={() => onPick(heading.id)}
          >
            <span className="min-w-0 truncate">{heading.label}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
