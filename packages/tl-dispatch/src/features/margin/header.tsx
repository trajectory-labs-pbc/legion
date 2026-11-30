import { Button } from "@legion/ui/components/button";
import { Tabs, TabsList, TabsTrigger } from "@legion/ui/components/tabs";
import { PanelRightCloseIcon } from "lucide-react";
import type { ReactNode } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { HotkeyTooltip } from "@/commands/hotkey-tooltip";
import { useRegisterCommands } from "@/commands/use-register-commands";
import type { MarginTab } from "@/data/margin";
import { NeedsYouMark } from "@/parts/needs-you";

const TAB_LABELS: Record<MarginTab, string> = { comments: "Comments", pinned: "Pinned" };

const useJumpActions = defineActions(
  appCatalog,
  "margin",
  ({ open, step }: { open: number; step: (by: 1 | -1) => void }) => ({
    "next-ask": { enabled: open > 0, run: () => step(1) },
    "previous-ask": { enabled: open > 0, run: () => step(-1) },
  })
);

/**
 * The margin's head, one 36 px row: its tabs (Comments, and Pinned on an issue), the open asks
 * that wait on the reader as one button that says their count and walks them in the document's
 * order (`j` and `k` on a document), Resolved, which shows the resolved threads and the asks folded
 * with them, and Hide margin.
 */
export function MarginHeader({
  tabs,
  tab,
  onTab,
  open,
  onStep,
  resolved,
  onHide,
}: {
  tabs: readonly MarginTab[];
  tab: MarginTab;
  onTab: (tab: MarginTab) => void;
  open: number;
  onStep: (by: 1 | -1) => void;
  /** The resolved threads and folded asks, when the tab lists any. */
  resolved: { count: number; shown: boolean; onToggle: () => void } | undefined;
  onHide: () => void;
}): ReactNode {
  useRegisterCommands(appCatalog, "margin", useJumpActions({ open, step: onStep }));
  return (
    <div className="flex h-9 shrink-0 items-center gap-1 border-b border-border pr-2 pl-3">
      {tabs.length === 0 ? null : (
        <Tabs onValueChange={(value: MarginTab) => onTab(value)} value={tab}>
          <TabsList aria-label="Margin" variant="line">
            {tabs.map((name) => (
              <TabsTrigger key={name} value={name}>
                {TAB_LABELS[name]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}
      <div className="ml-auto flex items-center gap-1">
        {open === 0 ? null : (
          <HotkeyTooltip commandId="margin.next-ask" label="Next ask that needs you">
            <Button
              aria-label={`Next ask that needs you, ${open} open`}
              data-slot="needs-you-jump"
              onClick={() => onStep(1)}
              size="sm"
              variant="ghost"
            >
              <NeedsYouMark aria-hidden count={open} />
              <span>Needs you</span>
            </Button>
          </HotkeyTooltip>
        )}
        {resolved === undefined ? null : (
          <Button
            aria-pressed={resolved.shown}
            onClick={resolved.onToggle}
            size="sm"
            variant="ghost"
          >
            Resolved {resolved.count}
          </Button>
        )}
        <HotkeyTooltip commandId="global.toggle-margin" label="Hide margin">
          <Button aria-label="Hide margin" onClick={onHide} size="icon-sm" variant="ghost">
            <PanelRightCloseIcon aria-hidden />
          </Button>
        </HotkeyTooltip>
      </div>
    </div>
  );
}
