import { Button } from "@legion/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@legion/ui/components/dropdown-menu";
import { ChevronsUpDownIcon, UserIcon } from "lucide-react";
import { CommandMenuItem } from "@/commands/command-menu-item";
import { useCommand } from "@/commands/use-command";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { AppNameLabel } from "./app-name";

/** The app's name at the sidebar's top, which opens the account's menu: who is signed in, the
 *  reader's own page, the flags, and Sign out. Sign out sits in the menu: two deliberate steps,
 *  never one stray click; it and Flags are the palette's commands, run as the palette runs them.
 *  Its own chunk: the menu's popup code is not needed for first paint. */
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
        aria-label={`Dispatch, signed in as ${login}`}
        disabled={pending}
        render={
          <Button
            className="min-w-0 justify-start pl-2"
            loading={pending}
            size="sm"
            variant="ghost"
          />
        }
      >
        <AppNameLabel />
        <ChevronsUpDownIcon aria-hidden data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-w-(--available-width) min-w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="truncate">Signed in as {login}</DropdownMenuLabel>
          <DropdownMenuItem
            render={
              <PageLink onClick={onNavigate} page={routes.people.person} params={{ login }} />
            }
          >
            <UserIcon aria-hidden data-icon="inline-start" />
            Your page
          </DropdownMenuItem>
          <CommandMenuItem commandId="global.flags" />
          <CommandMenuItem commandId="global.sign-out" />
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
