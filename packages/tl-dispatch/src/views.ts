/**
 * Upstream view files that no page owns, as paths or globs under upstream's `web/src`. With each
 * route file's `views`, they name the owner of each view file under `features/`; a file in two
 * lists fails the view map, and a file in none takes the owner of what loads it. An exact
 * path wins over a glob, so a file another owner renders can leave its folder's owner.
 */

/** The shell's views: the frame every page renders in. */
export const shellViews: readonly string[] = [
  "features/shell/**",
  "features/search/**",
  "features/sidebar/**",
  "features/writes/**",
  // Files of page folders only the shell renders.
  "features/inbox/DraftsNotKept.tsx",
  "features/inbox/InboxDrawer.tsx",
  "features/issue-page/IconRail.tsx",
  "features/issue/CreateIssueDialog.tsx",
  "features/issue/RelatedItems.tsx",
];

/** Widgets several pages mount; they stay upstream's until the issue page is rebuilt. */
export const widgetViews: Readonly<Record<string, readonly string[]>> = {
  activity: ["features/activity/**"],
  "agent-view": ["features/agent-view/**"],
  artifacts: ["features/artifacts/**"],
  conversation: ["features/conversation/**"],
  doc: ["features/doc/**"],
  margin: ["features/margin/**"],
};

/**
 * Views more than one owner renders. A change to one is ported to every rebuilt page, shell or
 * widget that loads it, which the import graph names. Only the files two owners load directly are
 * listed: a page's file that only its page and shared files load is shared too
 * (tests/map/coverage.ts, effectiveOwners).
 */
export const sharedViews: Readonly<Record<string, readonly string[]>> = {
  // Reference links, previews, Markdown bodies and timestamps: drawn on nearly every page.
  refs: ["features/refs/**"],
  pages: [
    "features/architecture/ComponentPicker.tsx",
    "features/credentials/RevocableList.tsx",
    "features/inbox/BlockedOnYou.tsx",
    "features/inbox/Inbox.tsx",
    "features/issue-page/margin-slot.tsx",
    "features/issue-page/reference-names.tsx",
    "features/issue-page/shell-navigation.tsx",
    "features/issue-page/shortcut-help-opener.tsx",
    "features/issue/ClaimChip.tsx",
    "features/issue/GitHubLink.tsx",
    "features/issue/PriorityControl.tsx",
    "features/issue/ProgressChips.tsx",
    "features/issue/RouteReach.tsx",
    "features/issue/SubscribedAgents.tsx",
    "features/project/IssuesTable.tsx",
    "features/project/issues-table-controls.tsx",
  ],
};

/**
 * Upstream view files the fork replaced. Each needs a whole-file pin in tests/map/copies.json, so an
 * upstream change to it stops the sync until it is ported or closed.
 */
export const replacedViews: readonly string[] = [
  "features/agents/BroadcastPage.tsx",
  "features/agents/BroadcastsPage.tsx",
  "features/credentials/CredentialDecisionButtons.tsx",
  "features/credentials/CredentialRecordFacts.tsx",
  "features/credentials/GrantsSection.tsx",
  "features/credentials/MachineLoginPage.tsx",
  "features/credentials/MachineLoginRoute.tsx",
  "features/credentials/MachineLoginsSection.tsx",
  "features/credentials/RevocableList.tsx",
  "features/credentials/SignInsSection.tsx",
  "features/delivery/DeliverySettingsForm.tsx",
  "features/delivery/DrillDown.tsx",
  "features/delivery/FacetPanel.tsx",
  "features/delivery/MeasuresPanel.tsx",
  "features/delivery/PRList.tsx",
  "features/delivery/PipelinePage.tsx",
  "features/delivery/SessionGroupsEditor.tsx",
  "features/delivery/SourceFreshness.tsx",
  "features/delivery/Sparkbars.tsx",
  "features/delivery/SpreadBars.tsx",
  "features/delivery/TargetBadge.tsx",
  "features/issue-page/IssuePagePreference.tsx",
  "features/search/AskHitStatus.tsx",
  "features/search/SearchFilterBar.tsx",
  "features/search/SearchOperators.tsx",
  "features/search/SearchPalette.tsx",
  "features/search/useBarScope.tsx",
  "features/settings/AgentTokensSection.tsx",
  "features/settings/ArchitectureSourcesSection.tsx",
  "features/settings/LegionDaemonsSection.tsx",
  "features/settings/ProjectSelect.tsx",
  "features/settings/ProjectsSection.tsx",
  "features/settings/SettingsPage.tsx",
  "features/shell/NotFoundPage.tsx",
  "features/sidebar/Sidebar.tsx",
];
