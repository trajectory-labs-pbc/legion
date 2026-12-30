import { Property, PropertyGroup } from "@legion/ui/blocks/properties-panel";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { Button } from "@legion/ui/ui/button";
import type { ReactNode } from "react";

import { PullRequestIcon } from "@/commands/icons";
import type { IssueDetails } from "@/data/issue/issue";
import { type PullRequest, pullRequestsOf } from "@/data/issue/sub-issues";
import type { ReleaseWrite } from "@/data/issue/writes/claim";
import { holderOf, type IssueHolder } from "@/data/issues/fields";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { HolderMark } from "@/parts/issue-row";
import { useFailureToast } from "./use-failure-toast";

const LINK = cn(
  textVariants(),
  "flex min-w-0 items-center gap-1.5 rounded-sm tabular-nums hover:underline focus-visible:outline-2 focus-visible:outline-focus"
);

/** The session that works on the issue, and the way to take the issue from it. */
function HeldBy({ holder, release }: { holder: IssueHolder; release: ReleaseWrite }): ReactNode {
  return (
    <Property label="Held by">
      <HolderMark holder={holder} />
      <span className="truncate">{holder.name}</span>
      <Button
        className="ml-auto text-muted-foreground"
        disabled={release.saving}
        onClick={release.run}
        size="sm"
        variant="ghost"
      >
        Release
      </Button>
    </Property>
  );
}

function PullRequests({ pulls }: { pulls: readonly PullRequest[] }): ReactNode {
  if (pulls.length === 0) return null;
  return (
    <Property label="Pull requests" wraps>
      {pulls.map((pull) => (
        <a className={LINK} href={pull.url} key={pull.url} rel="noreferrer" target="_blank">
          <PullRequestIcon aria-hidden className="size-4" />
          {pull.name}
        </a>
      ))}
    </Property>
  );
}

/** Issues this one is tied to, by their keys. */
function RelatedIssues({ keys, label }: { keys: readonly string[]; label: string }): ReactNode {
  if (keys.length === 0) return null;
  return (
    <Property label={label} wraps>
      <span className="flex min-w-0 flex-wrap gap-x-2">
        {keys.map((key) => (
          <PageLink className={LINK} key={key} page={routes.issue.issue} params={{ key }}>
            {key}
          </PageLink>
        ))}
      </span>
    </Property>
  );
}

/** Who works on the issue and what it is tied to. Only what there is is drawn. */
export function WorkProperties({
  issue,
  release,
}: {
  issue: IssueDetails;
  release: ReleaseWrite;
}): ReactNode {
  useFailureToast(release);
  const holder = holderOf(issue.claim);
  const pulls = pullRequestsOf(issue.external_links);
  const waitsOn = issue.blocked_by ?? [];
  const holdsUp = issue.blocks ?? [];
  if (holder === undefined && pulls.length + waitsOn.length + holdsUp.length === 0) return null;
  return (
    <PropertyGroup title="Work">
      {holder === undefined ? null : <HeldBy holder={holder} release={release} />}
      <PullRequests pulls={pulls} />
      <RelatedIssues keys={waitsOn} label="Waits on" />
      <RelatedIssues keys={holdsUp} label="Holds up" />
    </PropertyGroup>
  );
}
