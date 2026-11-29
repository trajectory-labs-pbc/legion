import { createCn } from "cn/config";
import type { ReactNode } from "react";

/** Merges class names as `cn` does, and knows the theme's layer, fade and disabled-look classes,
 *  so a caller's `z-*`, `duration-*` or `opacity-*` replaces a part's token class. */
export const cn = createCn({
  extend: {
    classGroups: {
      z: [{ z: ["raised", "overlay"] }],
      duration: [{ duration: ["popup", "modal"] }],
      opacity: [{ opacity: ["disabled"] }],
    },
  },
});

/** Whether a slot holds something to draw: React draws nothing for null, undefined or false. */
export const isDrawn = (node: ReactNode): boolean =>
  node !== null && node !== undefined && node !== false;
