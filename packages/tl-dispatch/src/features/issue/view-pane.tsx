import { type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from "react";

/** One view of the page. Its content mounts when the view first shows and then stays, hidden, so
 *  a document stays connected and a draft stays typed while the reader looks at another view. */
export function ViewPane({ shown, children }: { shown: boolean; children: ReactNode }): ReactNode {
  const [opened, setOpened] = useState(shown);
  if (shown && !opened) setOpened(true);
  return opened ? (
    <div className="flex min-h-full flex-col" hidden={!shown}>
      {children}
    </div>
  ) : null;
}

/** The box that scrolls `element`: the page's body, or the whole record where it scrolls as one. */
function scrollerOf(element: HTMLElement): HTMLElement {
  const { overflowY } = getComputedStyle(element);
  const parent = element.parentElement;
  return overflowY === "auto" || overflowY === "scroll" || parent === null
    ? element
    : scrollerOf(parent);
}

/** Keeps the place in each view: back in a view, the reader is where they left it. An address that
 *  names a section lands on it at each `arrival`. The place holds while the parts around it are
 *  still loading, until the reader scrolls or acts in the page. */
export function useViewPlace(
  body: RefObject<HTMLElement | null>,
  view: string,
  section: string | undefined,
  arrival: string
): void {
  const places = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const content = body.current;
    if (content === null) return;
    const box = scrollerOf(content);
    const kept = places.current;
    const left = kept.get(view) ?? 0;
    let placed = 0;
    const place = () => {
      const landing =
        section === undefined ? null : content.querySelector(`#${CSS.escape(section)}`);
      if (landing === null) box.scrollTop = left;
      else landing.scrollIntoView({ block: "start" });
      placed = box.scrollTop;
    };
    place();
    const growth = new ResizeObserver(place);
    const column = content.firstElementChild;
    if ((section !== undefined || left > 0) && column !== null) {
      growth.observe(column);
      // The browser's own scroll anchoring would move the box as the parts load, as a reader does.
      box.style.overflowAnchor = "none";
    }
    const letGo = () => {
      growth.disconnect();
      box.style.overflowAnchor = "";
    };
    const onScroll = () => {
      kept.set(view, box.scrollTop);
      if (box.scrollTop !== placed) letGo();
    };
    box.addEventListener("scroll", onScroll, { passive: true });
    content.addEventListener("pointerdown", letGo);
    content.addEventListener("focusin", letGo);
    return () => {
      letGo();
      box.removeEventListener("scroll", onScroll);
      content.removeEventListener("pointerdown", letGo);
      content.removeEventListener("focusin", letGo);
    };
    // `arrival` is not read: it runs the landing again at an address followed again.
  }, [body, view, section, arrival]);
}
