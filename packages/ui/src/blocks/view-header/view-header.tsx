import { type ReactNode, useRef, useState } from "react";
import { Count } from "#registry/legion/components/value/count";
import { headerBarClass, headerEndClass } from "#registry/legion/lib/header-styles";
import { cn, isDrawn } from "#registry/legion/lib/utils";
import { SurfaceTitle } from "#registry/legion/ui/heading";

/** A view's one header row, 44 px with a line under it (FR3): at the left `start`, the title, its
 *  count, `tabs`, then `controls`; at the right `end`. With `endWraps`, below 768 px `end` takes a
 *  full-width line of its own under the row, as the same elements. With `titleHidden`, the h1 is
 *  read out and not drawn, as where the first tab names the page. */
function ViewHeader({
  title,
  titleHidden = false,
  count,
  start,
  tabs,
  controls,
  end,
  endWraps = false,
}: {
  /** The page's title, its h1. */
  title: ReactNode;
  titleHidden?: boolean;
  /** The view's row count; none at zero. */
  count?: number;
  /** The frame's control before the title, such as Show sidebar. */
  start?: ReactNode;
  tabs?: ReactNode;
  /** The view's own controls after the tabs, such as its Filter and Display buttons. */
  controls?: ReactNode;
  end?: ReactNode;
  endWraps?: boolean;
}) {
  return (
    <header
      className={cn(headerBarClass, endWraps && "max-md:h-auto max-md:flex-wrap max-md:pb-2")}
      data-slot="view-header"
    >
      {start}
      <SurfaceTitle className={cn("truncate", titleHidden && "sr-only")} size="group">
        {title}
      </SurfaceTitle>
      {count === undefined ? null : <Count value={count} />}
      {isDrawn(tabs) ? (
        <div
          className={cn(
            "-mx-1 flex min-w-0 items-center gap-1 overflow-x-clip px-1",
            endWraps && "max-md:min-h-11"
          )}
        >
          {tabs}
        </div>
      ) : null}
      {isDrawn(controls) ? <div className="flex min-w-0 items-center gap-1">{controls}</div> : null}
      {isDrawn(end) ? (
        <div className={cn(headerEndClass, endWraps && "max-md:ml-0 max-md:basis-full")}>{end}</div>
      ) : null}
    </header>
  );
}

/** One menu of a view's header, opened by its button or by a key. */
interface HeaderMenu {
  open: boolean;
  /** For the menu's command: opens it, and keeps where the focus was, such as a row. */
  openByKey: () => void;
  /** For the menu's button. */
  onOpenChange: (open: boolean) => void;
  /** Where Escape gives the focus back: where a key opened the menu from while it is still on
   *  the page, else the menu's button. */
  returnFocusTo: () => HTMLElement | null;
}

/** A header menu's state. While `shown` is false the header is not drawn, and the menu closes,
 *  so it never opens again on its own when the header comes back. */
function useHeaderMenu(shown: boolean): HeaderMenu {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  if (!shown && open) setOpen(false);
  return {
    open,
    openByKey: () => {
      const from = document.activeElement;
      opener.current = from instanceof HTMLElement && from !== document.body ? from : null;
      setOpen(true);
    },
    onOpenChange: (next) => {
      if (next) opener.current = null;
      setOpen(next);
    },
    returnFocusTo: () => (opener.current?.isConnected ? opener.current : null),
  };
}

export { useHeaderMenu, ViewHeader };
