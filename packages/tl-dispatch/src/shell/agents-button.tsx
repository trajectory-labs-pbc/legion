import { LabelIconButton } from "@/commands/hotkey-tooltip";
import { AgentIcon } from "@/commands/icons";

import type { AgentColumn } from "./use-shell-layout";

/** Opens the open agents' sheet, where the workspace has no room for their column. */
export function AgentsButton({ agents }: { agents: AgentColumn }) {
  return (
    <LabelIconButton
      aria-expanded={agents.sheetOpen}
      label="Open agents"
      onClick={() => agents.setSheetOpen(true)}
      ref={agents.sheetTrigger}
      side="bottom"
    >
      <AgentIcon aria-hidden />
    </LabelIconButton>
  );
}
