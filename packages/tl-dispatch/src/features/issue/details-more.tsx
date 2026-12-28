import { PropertiesPanel, PropertyBlock } from "@legion/ui/blocks/properties-panel";
import type { ReactNode } from "react";

import { type IssueDetails, isClosed } from "@/data/issue/issue";
import { otherLinksOf } from "@/data/issue/sub-issues";
import type { IssueWrites } from "@/data/issue/writes";
import {
  AgentName,
  Collaborators,
  ExternalLink,
  IssueComponentsLine,
  IssueParentDetails,
  IssuePriorityLine,
  IssueRouteDetails,
  RepoControl,
  UnreachableRouteMarker,
} from "@/upstream/widgets/issue-fields";
import { Fold, useOneFold } from "./fold";
import { useOneOpen } from "./one-open";
import { WriteFailure } from "./write-failure";

/** The facts a reader seldom needs, under the ones they do: folded, in upstream's own editors. */
export function IssueDetailsMore({
  issue,
  asksPeople,
  arrival,
  writes,
}: {
  issue: IssueDetails;
  /** The address asks for who worked the issue. */
  asksPeople: boolean;
  arrival: string;
  writes: IssueWrites;
}): ReactNode {
  const people = useOneFold(asksPeople ? "people" : undefined, arrival);
  const closed = isClosed(issue);
  const links = otherLinksOf(issue.external_links);
  const opening = useOneOpen<"parent" | "route">();
  const editor = (field: "parent" | "route") => ({
    drafts: writes.drafts.drafts,
    editing: opening(field).open,
    isClosed: closed,
    onCancel: () => {
      if (field === "parent") writes.drafts.drafts.discardParent();
      else writes.drafts.drafts.discardRoute();
      opening(field).onOpenChange(false);
    },
    onEditingChange: opening(field).onOpenChange,
    saving: writes.drafts.saving,
  });
  return (
    <div className="px-6 pb-4 lg:px-3">
      <Fold title="More properties">
        <div className="-mx-3">
          <PropertiesPanel label="More properties" stacked>
            <PropertyBlock label="Parent">
              <IssueParentDetails
                {...editor("parent")}
                parent={issue.parent}
                project={issue.project}
              />
              <WriteFailure failure={writes.drafts.failures.parent} />
            </PropertyBlock>
            {links.length === 0 ? null : (
              <PropertyBlock label="Links">
                {links.map((link) => (
                  <ExternalLink key={link.url} link={link} />
                ))}
              </PropertyBlock>
            )}
            <PropertyBlock label="Advances">
              <IssuePriorityLine disabled={closed} issue={issue} />
            </PropertyBlock>
            <PropertyBlock label="Repository">
              <RepoControl
                disabled={closed}
                issueKey={issue.key}
                project={issue.project}
                repo={issue.repo}
                resolvedRepo={issue.resolved_repo}
              />
            </PropertyBlock>
            <PropertyBlock label="Components">
              <IssueComponentsLine issue={issue} />
            </PropertyBlock>
            <PropertyBlock label="Message route">
              <UnreachableRouteMarker issue={issue} showRoute />
              <IssueRouteDetails {...editor("route")} />
              <WriteFailure failure={writes.drafts.failures.route} />
            </PropertyBlock>
            {issue.created_by == null ? null : (
              <PropertyBlock label="Opened by">
                <AgentName actor={issue.created_by} inline />
              </PropertyBlock>
            )}
          </PropertiesPanel>
        </div>
      </Fold>
      <Fold opening={people("people")} title="People">
        <Collaborators issueKey={issue.key} />
      </Fold>
    </div>
  );
}
