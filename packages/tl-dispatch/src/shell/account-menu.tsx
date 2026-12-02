import { Button } from "@legion/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@legion/ui/components/dropdown-menu";
import { textVariants } from "@legion/ui/lib/typography";
import { ChevronsUpDownIcon, UserIcon } from "lucide-react";
import { CommandMenuItem } from "@/commands/command-menu-item";
import { useCommand } from "@/commands/use-command";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";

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
          <UserIcon aria-hidden data-icon="inline-start" />
          Your page
        </DropdownMenuItem>
        <CommandMenuItem commandId="global.flags" />
        <CommandMenuItem commandId="global.sign-out" />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
