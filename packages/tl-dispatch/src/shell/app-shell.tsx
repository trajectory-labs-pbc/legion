import type { AuthenticatedUser } from "@/data/session";
import { PageReadTogether } from "@/upstream/shell";

import { CompactHeader } from "./compact-header";
import { ContentPanel } from "./content-panel";
import { MainRegion } from "./main-region";
import { MarginRegion } from "./margin-region";
import { NavigationDrawer } from "./navigation-drawer";
import { NavigationPanel } from "./navigation-panel";
import { ShellBackground } from "./shell-background";
import { ShellDialogs } from "./shell-dialogs";
import { ShellFrame } from "./shell-frame";
import { ShellProviders } from "./shell-providers";
import { SidebarRegion } from "./sidebar-region";
import { SignOutQuestion } from "./sign-out-question";
import { StatusCorner } from "./status-corner";
import { useShellLayout } from "./use-shell-layout";
import { useShellOverlays } from "./use-shell-overlays";
import { useSignOut } from "./use-sign-out";

/** The frame around every page: the layout's regions and the page outlet. */
export function AppShell({ user }: { user: AuthenticatedUser }) {
  const signOut = useSignOut(user.login);
  const shell = useShellLayout(user.login);
  const { preferences } = shell;
  const overlays = useShellOverlays(shell, signOut.pending ? undefined : signOut.start);
  const panel = (
    <NavigationPanel
      closeButtonRef={overlays.closeButtonRef}
      compact={shell.inDrawer}
      onClose={overlays.closeNavigation}
      user={user}
    />
  );
  return (
    <ShellProviders
      agentWorkspace={shell.workspace.navigation}
      drawer={shell.detailsDrawer}
      navigation={overlays.shellNavigation}
      openShortcuts={overlays.openShortcuts}
    >
      <ShellFrame fillsViewport={shell.fillsViewport}>
        <StatusCorner signOut={signOut} />
        {shell.compact && !shell.issueFrame && !overlays.pageBar ? (
          <CompactHeader
            agents={shell.workspace.shown ? shell.agents : undefined}
            navigationOpen={overlays.navigationOpen}
            onInbox={shell.onInbox}
            onOpenNavigation={overlays.openNavigation}
          />
        ) : null}
        {shell.inDrawer ? (
          <NavigationDrawer
            initialFocus={overlays.closeButtonRef}
            onClose={overlays.closeNavigation}
            open={overlays.navigationOpen}
          >
            {panel}
          </NavigationDrawer>
        ) : null}
        <SidebarRegion
          folded={preferences.sidebarHidden}
          inDrawer={shell.inDrawer}
          issueRail={shell.issueFrame && !shell.compact}
          navigationOpen={overlays.navigationOpen}
          onOpenNavigation={overlays.openNavigation}
          project={shell.project}
          sidebarRef={overlays.sidebarRef}
          user={user}
        >
          {panel}
        </SidebarRegion>
        <ContentPanel
          fillsViewport={shell.fillsViewport}
          issueFrame={shell.issueFrame}
          marginRail={
            (shell.hasMargin && preferences.marginHidden) ||
            (shell.workspace.shown && shell.agents.hidden)
          }
          openerRef={overlays.openerRef}
          sidebarFolded={preferences.sidebarHidden && !shell.inDrawer}
        >
          <PageReadTogether page={shell.pathname}>
            <MainRegion shell={shell} />
            {shell.forkIssuePage ? null : (
              <MarginRegion pathname={shell.pathname} preferences={preferences} />
            )}
          </PageReadTogether>
        </ContentPanel>
        <ShellDialogs
          closeCreate={overlays.closeCreate}
          closeSearch={overlays.closeSearch}
          createOpen={overlays.createOpen}
          flagsOpen={overlays.flagsOpen}
          newIssuePage={shell.newIssuePage}
          setFlagsOpen={overlays.setFlagsOpen}
          searchOpen={overlays.searchOpen}
          shortcuts={overlays.shortcuts}
        />
        <ShellBackground
          closeInboxDrawer={overlays.closeInboxDrawer}
          inboxDrawerOpen={overlays.inboxDrawerOpen}
          login={user.login}
        />
        <SignOutQuestion
          onConfirm={signOut.confirm}
          onDismiss={signOut.dismiss}
          open={signOut.asking}
          question={signOut.question}
        />
      </ShellFrame>
    </ShellProviders>
  );
}
