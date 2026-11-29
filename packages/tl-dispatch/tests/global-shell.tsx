import { appCatalog } from "@/commands/app-catalog";
import { useRegisterCommands } from "@/commands/use-register-commands";
import { useGlobalCommands } from "@/shell/global-commands";
import { specsFor } from "./specs";

const none = () => undefined;

/** The shell's own global commands, as they run, with the palette's opening recorded in `opened`. */
export function ShellKeys({ opened }: { opened: string[] }) {
  useGlobalCommands({
    openSearch: () => opened.push("palette"),
    toggleShortcuts: none,
    createIssue: none,
    goTo: none,
    openDocuments: undefined,
    openAnswers: none,
    openMachineLogins: none,
    signOut: undefined,
    toggleInboxDrawer: undefined,
    toggleSidebar: undefined,
    toggleMargin: undefined,
  });
  return null;
}

/** Mounts every global command, each recording its id when it runs; those in `shut` are off. */
export function GlobalCommands({
  fired = [],
  shut = [],
}: {
  fired?: string[];
  shut?: readonly string[];
}) {
  useRegisterCommands(
    appCatalog,
    "global",
    specsFor(appCatalog, "global", (command) => ({
      enabled: !shut.includes(command.id),
      run: () => fired.push(command.id),
    }))
  );
  return null;
}
