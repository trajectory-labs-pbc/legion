import { Badge } from "@legion/ui/ui/badge";
import { Button } from "@legion/ui/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@legion/ui/ui/dropdown-menu";
import type { ReactNode } from "react";

import { CopyReferenceIcon, MoreIcon } from "@/commands/icons";
import { type DocumentToolbar, isUnsettled } from "@/data/issue/document";
import { usePageToasts } from "@/parts/toasts";
import { ConnectionDot } from "@/upstream/widgets/connection-dot";

const CURRENT = "current";

/** What a document offers, in one menu at the end of its name: its versions, naming one, and a link
 *  to the block the reader is in. Beside it stand only what the reader must know: an older version
 *  shown, or edits that wait for the connection. */
export function DocumentMenu({
  title,
  toolbar,
  version,
  showDiff,
  closed,
  onVersionChange,
  onShowDiffChange,
}: {
  title: string;
  toolbar: DocumentToolbar;
  version: number | undefined;
  showDiff: boolean;
  closed: boolean;
  onVersionChange: (version: number | null) => void;
  onShowDiffChange: (shown: boolean) => void;
}): ReactNode {
  const raise = usePageToasts();
  const copyBlock = async () => {
    const copied = await toolbar.copyBlockLink().catch(() => false);
    raise(
      copied
        ? { icon: <CopyReferenceIcon />, title: "Copied link to block" }
        : { failure: true, title: "Could not copy the link to the block" }
    );
  };
  return (
    <>
      {isUnsettled(toolbar) ? (
        <ConnectionDot connection={toolbar.connection} pending={toolbar.pending} />
      ) : null}
      {version === undefined ? null : (
        <>
          <Badge variant="secondary">Version {version}</Badge>
          <Button onClick={() => onShowDiffChange(!showDiff)} size="sm" variant="ghost">
            {showDiff ? "Show version" : "Compare with current"}
          </Button>
        </>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`${title} options`}
          render={<Button size="icon-sm" variant="ghost" />}
        >
          <MoreIcon aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuGroup>
            {version === undefined ? (
              <DropdownMenuItem onClick={() => void copyBlock()}>
                Copy link to block
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              disabled={closed || toolbar.isNamingVersion}
              onClick={toolbar.requestNamedVersion}
            >
              Name this version
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel>Versions</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              onValueChange={(value) => onVersionChange(value === CURRENT ? null : Number(value))}
              value={version === undefined ? CURRENT : String(version)}
            >
              <DropdownMenuRadioItem value={CURRENT}>Current</DropdownMenuRadioItem>
              {toolbar.versions.map(({ number, named, summary }) => (
                <DropdownMenuRadioItem key={number} value={String(number)}>
                  <span className="truncate">
                    Version {number}
                    {named && summary !== null ? ` · ${summary}` : null}
                  </span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
