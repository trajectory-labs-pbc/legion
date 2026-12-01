import { Button } from "@legion/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@legion/ui/components/dropdown-menu";
import { textVariants } from "@legion/ui/lib/typography";
import { ChevronsUpDownIcon, UserIcon } from "lucide-react";
import type { CommandId } from "@/commands/app-catalog";
import { commandStore } from "@/commands/command-store";
import { useCommand } from "@/commands/use-command";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";

/** One of the palette's commands as a menu item, while it is mounted: its label, icon and gate. */
function CommandItem({ id }: { id: CommandId }) {
  const view = useCommand(id);
  if (view === undefined) return null;
  const Icon = view.command.icon;
  return (
    <DropdownMenuItem disabled={!view.enabled} onClick={() => commandStore.run(id)}>
      {Icon === undefined ? null : <Icon aria-hidden />}
      {view.label}
    </DropdownMenuItem>
  );
}

/** The account's button and menu: the reader's own page, the flags, and Sign out. Sign out sits
 *  in the menu: two deliberate steps, never one stray click; it and Flags are the palette's
 *  commands, run as the palette runs them. Its own chunk: the menu's popup code is not needed for
 *  first paint. */
export function AccountMenu({
  login,
  onNavigate,
}: {
  login: string;
  /** Called when the reader opens their page, so a drawer closes. */
  onNavigate?: () => void;
}) {
  // The shell shuts the command while a sign-out is under way.
  const pending = useCommand("global.sign-out")?.enabled === false;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={pending}
        render={
          <Button className="w-full justify-start" loading={pending} size="sm" variant="ghost" />
        }
      >
        <span
          className={textVariants({
            className: "min-w-0 flex-1 truncate text-left",
            size: "caption",
            tone: "muted",
          })}
        >
          Signed in as {login}
        </span>
        <ChevronsUpDownIcon aria-hidden data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-(--anchor-width)" side="top">
        <DropdownMenuItem
          render={<PageLink onClick={onNavigate} page={routes.people.person} params={{ login }} />}
        >
          <UserIcon aria-hidden />
          Your page
        </DropdownMenuItem>
        <CommandItem id="global.flags" />
        <CommandItem id="global.sign-out" />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
