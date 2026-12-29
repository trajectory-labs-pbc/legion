import { createCn } from "cn/engine";
import type { ReactNode } from "react";

import tables from "#registry/legion/lib/cn-tables";

/** Merges class names as `cn` does, and knows the theme's token classes (`bun run cn-tables`). */
export const cn = createCn(tables);

export const isDrawn = (node: ReactNode): boolean =>
  node !== null && node !== undefined && node !== false;
