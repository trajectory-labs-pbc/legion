import { RecordHeader } from "@legion/ui/blocks/record-header";
import { recordColumnClass } from "@legion/ui/lib/record-column";
import { cn } from "@legion/ui/lib/utils";
import { Alert, AlertAction, AlertTitle } from "@legion/ui/ui/alert";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@legion/ui/ui/breadcrumb";
import { Button } from "@legion/ui/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@legion/ui/ui/tooltip";
import type { ReactNode } from "react";

import { CommandButton } from "@/commands/command-button";
import { CopyReferenceIcon } from "@/commands/icons";
import { type IssueDetails, isClosed } from "@/data/issue/issue";
import type { IssueWrites } from "@/data/issue/writes/use-issue-writes";
import { ISSUE_VIEWS, type IssueView, issueViewHref } from "@/navigation/issue-address";
import { HrefLink, PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { copyWithToast } from "@/parts/toasts";
import { ViewTabLink } from "@/parts/view-header";
import { IssueTitle, IssueTitleNote } from "./title";
import type { FieldEditing } from "./use-issue-commands";

const VIEW_LABELS: Record<IssueView, string> = {
  discussion: "Discussion",
  files: "Files",
  overview: "Overview",
  progress: "Progress",
};

/** Where the issue is. While it loads only its key is known. */
export function IssueCrumbs({
  issueKey,
  issue,
}: {
  issueKey: string;
  issue?: IssueDetails;
}): ReactNode {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        {issue === undefined ? null : (
          <>
            <BreadcrumbItem>
              <BreadcrumbLink
                render={<PageLink page={routes.project.issues} params={{ key: issue.project }} />}
              >
                {issue.project}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
          </>
        )}
        {issue?.parent == null ? null : (
          <>
            <BreadcrumbItem>
              <BreadcrumbLink
                render={<PageLink page={routes.issue.issue} params={{ key: issue.parent }} />}
              >
                {issue.parent}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
          </>
        )}
        <BreadcrumbItem>
          <BreadcrumbPage className="tabular-nums">{issueKey}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}

const copyLink = () =>
  void copyWithToast({
    icon: <CopyReferenceIcon />,
    text: window.location.href,
    title: "Copied link",
  });

/** The page's header: where the issue is, its actions, its title, and the way to each view. */
export function IssueHeader({
  editing,
  issue,
  view,
  writes,
}: {
  editing: FieldEditing;
  issue: IssueDetails;
  view: IssueView;
  writes: Pick<IssueWrites, "pin" | "status" | "title">;
}): ReactNode {
  return (
    <>
      <RecordHeader
        breadcrumb={<IssueCrumbs issue={issue} issueKey={issue.key} />}
        end={
          <>
            <CommandButton
              aria-pressed={writes.pin.pinned}
              className="aria-pressed:bg-accent"
              commandId="issue.pin"
              size="icon-sm"
              tooltipSide="bottom"
            />
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    aria-label="Copy link"
                    onClick={copyLink}
                    size="icon-sm"
                    variant="ghost"
                  />
                }
              >
                <CopyReferenceIcon aria-hidden />
              </TooltipTrigger>
              <TooltipContent>Copy link</TooltipContent>
            </Tooltip>
            {/* From 1024 px the panel's own tabs switch it. */}
            <CommandButton
              className="lg:hidden"
              commandId="global.toggle-margin"
              size="icon-sm"
              tooltipSide="bottom"
            />
          </>
        }
        note={<IssueTitleNote write={writes.title} />}
        title={
          <IssueTitle closed={isClosed(issue)} opening={editing("title")} write={writes.title} />
        }
        views={
          <nav aria-label="Issue views" className="-ml-2 flex items-center gap-1 pb-2">
            {ISSUE_VIEWS.map((name) => (
              <ViewTabLink
                key={name}
                tab={{
                  current: name === view,
                  label: VIEW_LABELS[name],
                  link: <HrefLink href={issueViewHref(issue.key, name)} />,
                }}
              />
            ))}
          </nav>
        }
      />
      {isClosed(issue) ? (
        <div className={cn(recordColumnClass, "pt-4")}>
          <Alert className="items-center" size="compact">
            <AlertTitle>This issue is closed.</AlertTitle>
            <AlertAction>
              <Button
                disabled={!writes.status.reopen.enabled}
                onClick={writes.status.reopen.run}
                size="sm"
                variant="outline"
              >
                Reopen
              </Button>
            </AlertAction>
          </Alert>
        </div>
      ) : null}
    </>
  );
}
