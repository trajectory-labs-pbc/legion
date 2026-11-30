import { cn } from "cn";
import {
  type ReactNode,
  type Ref,
  type RefObject,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import {
  RecordTitleOutContext,
  recordBodyClass,
  recordFrameClass,
  recordOutlineFrameClass,
  recordOutlineTextClass,
  recordPanelColumnClass,
} from "#registry/legion/lib/record-frame";
import { headingVariants, textBoxCentred, textBoxClass } from "#registry/legion/lib/typography";
import { isDrawn } from "#registry/legion/lib/utils";
import { SurfaceTitle } from "#registry/legion/ui/heading";

/** A record's title as the first block of its text box (IV2, IV5): the page's h1 at 20 px, which
 *  wraps and never truncates, with the record's glyph before it, outside its name. It scrolls with
 *  the text. A conversation, whose turns are its own text box, draws it first too. */
function RecordTitle({
  leading,
  ref,
  children,
}: {
  leading?: ReactNode;
  ref?: Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-start gap-2" data-slot="record-title" ref={ref}>
      {isDrawn(leading) ? (
        // One title line high, so the glyph centres on the title's first line.
        <span className={cn(headingVariants({ size: "page" }), "flex h-lh shrink-0 items-center")}>
          {leading}
        </span>
      ) : null}
      <SurfaceTitle className="min-w-0" size="page">
        {children}
      </SurfaceTitle>
    </div>
  );
}

const WIDE = "(min-width: 1024px)";

function subscribeWide(change: () => void): () => void {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}

/** Whether the page is 1024 px wide or more, where the panel is a column of its own. */
function useWide(): boolean {
  return useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches);
}

/** Whether the title has left the scroller: no title drawn counts as out. */
function useTitleOut(
  scroller: RefObject<HTMLElement | null>,
  title: RefObject<HTMLElement | null>,
  drawn: boolean
): boolean {
  const [out, setOut] = useState(false);
  useEffect(() => {
    const root = scroller.current;
    const target = title.current;
    if (!drawn || root === null || target === null || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      ([entry]) => setOut(entry !== undefined && !entry.isIntersecting),
      { root }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [scroller, title, drawn]);
  return !drawn || out;
}

/** A record's page (IV1): the header, the properties panel and the body. From 1024 px the panel is
 *  a 280 px column at the right, with a line at its left, from the top of the header to the
 *  bottom, and the header and the body are the main column. Below 1024 px the panel is the text
 *  box's second block, a row of chips under the title. Tab goes header, panel, body at every
 *  width. The body and the panel each scroll on their own; only the header's bar stays (FR4). The
 *  body is the one text box, each block centred in the main column, the title its first block
 *  (IV2). Once the title has left the body, the header's breadcrumb names the record
 *  (`useRecordTitleOut`, IV4). It fills its flex column. */
function RecordView({
  header,
  title,
  leading,
  panel,
  aside,
  children,
}: {
  /** A `RecordHeader`. */
  header: ReactNode;
  /** The record's name, the page's h1; none while the record failed to load. */
  title?: ReactNode;
  /** The record's glyph before the title, outside its name. */
  leading?: ReactNode;
  /** A `PropertiesPanel`; none while the page hides it. */
  panel?: ReactNode;
  /** What stays beside the text as it scrolls, such as a document's outline; it shows itself
   *  only where it fits, which it asks of the frame (`recordOutlineClass`). */
  aside?: ReactNode;
  /** The body: the description, the record's children, its activity. */
  children: ReactNode;
}) {
  const wide = useWide();
  const body = useRef<HTMLDivElement>(null);
  const titleBlock = useRef<HTMLDivElement>(null);
  const titleOut = useTitleOut(body, titleBlock, isDrawn(title));
  const drawsPanel = isDrawn(panel);
  return (
    <RecordTitleOutContext value={titleOut}>
      <div
        className={cn(recordFrameClass, isDrawn(aside) && recordOutlineFrameClass)}
        data-slot="record-view"
      >
        <div className="col-start-1 row-start-1 min-w-0">{header}</div>
        {drawsPanel && wide ? (
          <div className={recordPanelColumnClass} data-slot="record-view-panel">
            {panel}
          </div>
        ) : null}
        <div className={recordBodyClass} data-slot="record-view-body" ref={body}>
          <div
            className={cn(
              textBoxClass,
              textBoxCentred,
              "flex-1",
              isDrawn(aside) && recordOutlineTextClass
            )}
            data-slot="record-view-text"
          >
            {isDrawn(title) ? (
              <RecordTitle leading={leading} ref={titleBlock}>
                {title}
              </RecordTitle>
            ) : null}
            {drawsPanel && !wide ? <div data-slot="record-view-panel">{panel}</div> : null}
            {children}
          </div>
          {aside}
        </div>
      </div>
    </RecordTitleOutContext>
  );
}

export { RecordTitle, RecordView };
