import { type ReactNode, useMemo, useRef } from "react";

import { isClosed, type UserState } from "@/data/issue/issue";
import { issuePartHref } from "@/navigation/issue-address";
import { HrefLink } from "@/navigation/page-link";
import { ViewTabLink } from "@/parts/view-header";
import { ActivityTab } from "@/upstream/widgets/activity";
import { ConversationTab } from "@/upstream/widgets/conversation";
import { ViewPane } from "./view-pane";
import type { IssueViewProps } from "./view-props";

const CONVERSATION = { label: "Conversation", part: "conversation" } as const;
const ALL_ACTIVITY = { label: "All activity", part: "activity" } as const;

/** What an address of one item, or of one handoff, opens the conversation at. */
function focusOf(route: IssueViewProps["route"]): string | undefined {
  if (route.kind === "handoff") return route.handoffId;
  return "id" in route ? route.id : undefined;
}

/** What people and agents said on the issue, or every event of it. */
export function DiscussionView({
  issue,
  route,
  place,
  shown,
  reader,
}: IssueViewProps & { reader: UserState }): ReactNode {
  const history = place.section === "history";
  const current = history ? ALL_ACTIVITY : CONVERSATION;
  const artifacts = useMemo(
    () => new Map((issue.artifacts ?? []).map((artifact) => [artifact.id, artifact])),
    [issue.artifacts]
  );
  const focus = focusOf(route);
  const switcher = useRef<HTMLElement>(null);
  // Upstream's list first scrolls to its newest turn, which puts the switch above it out of sight.
  // The newest turn is at the top, so the top of the view shows both.
  const startAtTop = () => switcher.current?.scrollIntoView({ block: "center" });
  return (
    <>
      <nav aria-label="Discussion views" className="-ml-2 mb-4 flex gap-1" ref={switcher}>
        {[CONVERSATION, ALL_ACTIVITY].map((view) => (
          <ViewTabLink
            key={view.part}
            tab={{
              current: view === current,
              label: view.label,
              link: <HrefLink href={issuePartHref(issue.key, view.part)} />,
            }}
          />
        ))}
      </nav>
      <ViewPane shown={!history}>
        <ConversationTab
          isClosed={isClosed(issue)}
          issueArtifacts={artifacts}
          issueKey={issue.key}
          state={reader}
          visible={shown && !history}
          {...(focus === undefined ? { onFirstPlacement: startAtTop } : { focusItemId: focus })}
        />
      </ViewPane>
      <ViewPane shown={history}>
        <ActivityTab issueKey={issue.key} state={reader} />
      </ViewPane>
    </>
  );
}
