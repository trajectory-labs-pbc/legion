import { createCn } from "cn/config";
import type { ReactNode } from "react";

import { cnTheme } from "#registry/legion/lib/cn-theme";

/** Merges class names as `cn` does, and knows the theme's token classes. */
export const cn = createCn(cnTheme);

/** Whether a slot holds something to draw: React draws nothing for null, undefined or false. */
export const isDrawn = (node: ReactNode): boolean =>
  node !== null && node !== undefined && node !== false;
