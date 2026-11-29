import { spyOn } from "bun:test";

// happy-dom lays nothing out and hit-tests nothing, so a conversation's scroller reads no height
// and no turn can be found under a point. This is the geometry instead, as upstream's own follow
// test draws it: the scroller is `VIEWPORT_HEIGHT` tall with its top edge at `VIEWPORT_TOP`, every
// turn is `TURN_HEIGHT` tall, and a read of `scrollTop` clamps to the scrollable range.

export const TURN_HEIGHT = 100;
export const VIEWPORT_HEIGHT = 300;
const VIEWPORT_TOP = 50;
const VIEWPORT = '[data-testid="conversation-viewport"]';
const TURN = "[data-message-id]";

function box(top: number, height: number): DOMRect {
  return {
    bottom: top + height,
    height,
    left: 0,
    right: 100,
    toJSON: () => ({}),
    top,
    width: 100,
    x: 0,
    y: top,
  };
}

function descriptor(name: string): PropertyDescriptor {
  let proto: object | null = HTMLElement.prototype;
  while (proto !== null) {
    const found = Object.getOwnPropertyDescriptor(proto, name);
    if (found !== undefined) return found;
    proto = Object.getPrototypeOf(proto);
  }
  throw new Error(`no ${name} on HTMLElement`);
}

const isViewport = (element: Element): element is HTMLElement =>
  element instanceof HTMLElement && element.matches(VIEWPORT);

/** Where an element outside the scroller sits on the screen: its top and bottom edges. */
export interface Placed {
  readonly top: number;
  readonly bottom: number;
}

/**
 * Lays out every conversation scroller drawn from here on, and each element outside it that one of
 * `placed`'s selectors matches; gives back what puts it all back.
 */
export function installTranscriptGeometry(
  placed: Readonly<Record<string, Placed>> = {}
): () => void {
  const originals = {
    clientHeight: descriptor("clientHeight"),
    scrollHeight: descriptor("scrollHeight"),
    scrollTop: descriptor("scrollTop"),
  };
  // What `HTMLElement.prototype` itself held, which the restore puts back or deletes.
  const owned = {
    clientHeight: Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientHeight"),
    scrollHeight: Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollHeight"),
    scrollTop: Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollTop"),
  };
  const tops = new WeakMap<HTMLElement, number>();
  const contentHeight = (element: HTMLElement) =>
    element.querySelectorAll(TURN).length * TURN_HEIGHT;
  Object.defineProperties(HTMLElement.prototype, {
    clientHeight: {
      configurable: true,
      get(this: HTMLElement) {
        return isViewport(this) ? VIEWPORT_HEIGHT : originals.clientHeight.get?.call(this);
      },
    },
    scrollHeight: {
      configurable: true,
      get(this: HTMLElement) {
        return isViewport(this) ? contentHeight(this) : originals.scrollHeight.get?.call(this);
      },
    },
    scrollTop: {
      configurable: true,
      get(this: HTMLElement) {
        if (!isViewport(this)) return originals.scrollTop.get?.call(this);
        const most = Math.max(0, contentHeight(this) - VIEWPORT_HEIGHT);
        return Math.max(0, Math.min(tops.get(this) ?? 0, most));
      },
      set(this: HTMLElement, value: number) {
        if (isViewport(this)) tops.set(this, value);
        else originals.scrollTop.set?.call(this, value);
      },
    },
  });
  const rects = spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
    this: Element
  ) {
    for (const [selector, edges] of Object.entries(placed)) {
      if (this.matches(selector)) return box(edges.top, edges.bottom - edges.top);
    }
    const viewport = this.closest<HTMLElement>(VIEWPORT);
    if (viewport === null) return box(0, 0);
    if (viewport === this) return box(VIEWPORT_TOP, VIEWPORT_HEIGHT);
    const index = [...viewport.querySelectorAll(TURN)].indexOf(this);
    return index === -1
      ? box(0, 0)
      : box(VIEWPORT_TOP + index * TURN_HEIGHT - viewport.scrollTop, TURN_HEIGHT);
  });
  const hits = spyOn(document, "elementFromPoint").mockImplementation((_x: number, y: number) => {
    const viewport = document.querySelector<HTMLElement>(VIEWPORT);
    if (viewport === null || y < VIEWPORT_TOP || y > VIEWPORT_TOP + VIEWPORT_HEIGHT) return null;
    const turns = [...viewport.querySelectorAll<HTMLElement>(TURN)];
    return turns[Math.floor((y - VIEWPORT_TOP + viewport.scrollTop) / TURN_HEIGHT)] ?? null;
  });
  return () => {
    for (const [name, own] of Object.entries(owned)) {
      if (own === undefined) Reflect.deleteProperty(HTMLElement.prototype, name);
      else Object.defineProperty(HTMLElement.prototype, name, own);
    }
    rects.mockRestore();
    hits.mockRestore();
  };
}

/** The conversation's scroller. */
export function viewport(): HTMLElement {
  const element = document.querySelector<HTMLElement>(VIEWPORT);
  if (element === null) throw new Error("no conversation scroller");
  return element;
}

/** The key of the turn at the scroller's top edge: the one the reader is reading. */
export function turnAtTop(): string | null {
  const element = viewport();
  const index = Math.floor(element.scrollTop / TURN_HEIGHT);
  return element.querySelectorAll(TURN)[index]?.getAttribute("data-message-id") ?? null;
}
