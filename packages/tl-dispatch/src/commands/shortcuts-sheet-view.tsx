import {
  ShortcutsSheet,
  type ShortcutSection as ShownSection,
} from "@legion/ui/blocks/shortcuts-sheet";
import { useMemo } from "react";

import { rowChips } from "./key-chips";
import type { ShortcutSection } from "./live-shortcuts";

export function shownSections(sections: readonly ShortcutSection[], mac: boolean): ShownSection[] {
  return sections.map(({ group, rows }) => ({
    id: group.id,
    label: group.label,
    rows: rows.map((row) => ({ id: row.id, label: row.label, keys: rowChips(row.keys, mac) })),
  }));
}

export interface ShortcutsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sections: readonly ShortcutSection[];
  mac: boolean;
}

export function ShortcutsSheetView({ open, onOpenChange, sections, mac }: ShortcutsSheetProps) {
  const shown = useMemo(() => shownSections(sections, mac), [sections, mac]);
  return <ShortcutsSheet onOpenChange={onOpenChange} open={open} sections={shown} />;
}
