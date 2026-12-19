import type { ReactNode } from "react";
import {
  type AgentWorkspace,
  AgentWorkspaceNavigation,
  type MarginDrawer,
  MarginProvider,
  MarginSlotProvider,
  ReferenceNamesProvider,
  type ShellNavigation,
  ShellNavigationContext,
  ShortcutHelpOpener,
} from "@/upstream/shell";

/** The contexts upstream's pages read from the shell. */
export function ShellProviders({
  agentWorkspace,
  children,
  drawer,
  navigation,
  openShortcuts,
}: {
  /** How a link to an agent opens in the workspace. */
  agentWorkspace: AgentWorkspace["navigation"] | null;
  children: ReactNode;
  drawer: MarginDrawer | undefined;
  navigation: ShellNavigation | undefined;
  openShortcuts: () => void;
}) {
  return (
    <MarginProvider>
      <ReferenceNamesProvider>
        <MarginSlotProvider drawer={drawer} drawsSlot={drawer !== undefined}>
          <ShellNavigationContext.Provider value={navigation}>
            <ShortcutHelpOpener.Provider value={openShortcuts}>
              <AgentWorkspaceNavigation.Provider value={agentWorkspace}>
                {children}
              </AgentWorkspaceNavigation.Provider>
            </ShortcutHelpOpener.Provider>
          </ShellNavigationContext.Provider>
        </MarginSlotProvider>
      </ReferenceNamesProvider>
    </MarginProvider>
  );
}
