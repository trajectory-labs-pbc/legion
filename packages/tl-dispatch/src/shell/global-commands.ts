import { type CommandState, defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { destinationShown, type NavName } from "@/commands/destinations";
import { focusSearchBox } from "@/commands/search-box";
import { useRegisterCommands } from "@/commands/use-register-commands";
import { useFlags } from "@/stores/flags";

/** What the shell's global commands do here; an absent action shuts its command's gate. */
export interface GlobalActions {
  openSearch: () => void;
  toggleShortcuts: () => void;
  createIssue: () => void;
  goTo: (destination: NavName) => void;
  /** The route's project's documents; absent off a project. */
  openDocuments: (() => void) | undefined;
  openAnswers: () => void;
  openMachineLogins: () => void;
  /** Absent while a sign-out is under way. */
  signOut: (() => void) | undefined;
  /** Absent on the Inbox, which is the inbox already. */
  toggleInboxDrawer: (() => void) | undefined;
  /** Absent where the layout has no sidebar to fold. */
  toggleSidebar: (() => void) | undefined;
  /** The margin, or an issue's Details drawer with a label and an effect that say so; absent
   *  with neither. */
  toggleMargin: Pick<CommandState, "effect" | "label" | "run"> | undefined;
  openFlags: () => void;
}

const off = (run: (() => void) | undefined): CommandState => ({
  enabled: run !== undefined,
  run: () => run?.(),
});

const useGlobalActions = defineActions(
  appCatalog,
  "global",
  (actions: GlobalActions & { shown: (destination: NavName) => boolean }) => {
    // A destination's chord is shut while its sidebar row is not listed.
    const go = (destination: NavName): CommandState => ({
      enabled: actions.shown(destination),
      run: () => actions.goTo(destination),
    });
    return {
      search: { run: actions.openSearch },
      "search-list": {
        run: () => {
          if (!focusSearchBox()) actions.openSearch();
        },
      },
      help: { run: actions.toggleShortcuts },
      create: { run: actions.createIssue },
      "go-inbox": go("inbox"),
      "go-issues": go("issues"),
      "go-agents": go("agents"),
      "go-priorities": go("priorities"),
      "go-delivery": go("delivery"),
      "go-pipeline": go("pipeline"),
      "go-machines": go("machines"),
      "go-settings": go("settings"),
      "go-documents": off(actions.openDocuments),
      "go-project": { run: actions.openSearch },
      "go-answered": { run: actions.openAnswers },
      "go-machine-logins": { run: actions.openMachineLogins },
      "inbox-drawer": off(actions.toggleInboxDrawer),
      "toggle-sidebar": off(actions.toggleSidebar),
      "toggle-margin": { ...off(actions.toggleMargin?.run), ...actions.toggleMargin },
      "sign-out": off(actions.signOut),
      flags: { run: actions.openFlags },
    };
  }
);

/** Registers the catalog's global commands with what they do in the shell now. */
export function useGlobalCommands(actions: GlobalActions): void {
  const flags = useFlags((state) => state.set);
  const shown = (destination: NavName) => destinationShown(destination, flags);
  useRegisterCommands(appCatalog, "global", useGlobalActions({ ...actions, shown }));
}
