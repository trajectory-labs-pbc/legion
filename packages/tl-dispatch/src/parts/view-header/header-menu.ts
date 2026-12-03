import { useRef, useState } from "react";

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
export function useHeaderMenu(shown: boolean): HeaderMenu {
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
