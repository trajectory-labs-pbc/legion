import { createCn } from "cn/engine";
import type { ReactNode } from "react";

import tables from "#registry/legion/lib/cn-tables";

/** Merges class names as `cn` does, and knows the theme's token classes (lib/cn-theme.ts). */
export const cn = createCn(tables);

/** Whether a slot holds something to draw: React draws nothing for null, undefined or false. */
export const isDrawn = (node: ReactNode): boolean =>
  node !== null && node !== undefined && node !== false;
