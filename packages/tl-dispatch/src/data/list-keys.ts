import type { KeyboardEvent } from "react";

import { isCompositionKey } from "@/upstream/logic/refs";

/**
 * A key in the box: an open list takes the arrows, Enter, Tab and Escape before Send does. A key
 * held with a modifier is the box's, and so is every key of an input method's composition, by
 * upstream's rule (`isCompositionKey`). Safari confirms a composition with an Enter that carries
 * only the key code 229, which Send's keymap would take as a send, so that Enter is stopped.
 */
export function listKeys(press: (key: string) => boolean) {
  return (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const native = event.nativeEvent;
    if (isCompositionKey(native)) {
      if (event.key === "Enter" && !native.isComposing) event.preventDefault();
      return;
    }
    if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
    if (press(event.key)) event.preventDefault();
  };
}
