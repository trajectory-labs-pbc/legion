import { Button } from "@legion/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@legion/ui/components/dropdown-menu";
import { headingVariants } from "@legion/ui/lib/typography";
import { ChevronsUpDownIcon, UserIcon } from "lucide-react";
import { commandStore } from "@/commands/command-store";
import { useCommand } from "@/commands/use-command";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";

/** The app's name at the sidebar's top, which opens the account's menu: who is signed in, the
 *  reader's own page, and Sign out. Sign out sits in the menu: two deliberate steps, never one stray
 *  click; it is the palette's Sign out command, run as the palette runs it. Its own chunk: the
 *  menu's popup code is not needed for first paint. */
export function AccountMenu({
  login,
  onNavigate,
}: {
  login: string;
  /** Called when the reader opens their page, so a drawer closes. */
  onNavigate?: () => void;
}) {
  const signOut = useCommand("global.sign-out");
  const SignOutIcon = signOut?.command.icon;
  // The shell shuts the command while a sign-out is under way.
  const pending = signOut?.enabled === false;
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
        <span className={headingVariants({ className: "truncate", size: "group" })}>Dispatch</span>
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
            <UserIcon aria-hidden />
            Your page
          </DropdownMenuItem>
          {signOut === undefined ? null : (
            <DropdownMenuItem
              disabled={!signOut.enabled}
              onClick={() => commandStore.run("global.sign-out")}
            >
              {SignOutIcon === undefined ? null : <SignOutIcon aria-hidden />}
              {signOut.label}
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
