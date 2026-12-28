import { RecordSkeleton, RecordView } from "@legion/ui/blocks/record-view";
import { type ReactNode, useRef, useState } from "react";

import {
  documentRoleAt,
  type IssueDetails,
  type IssueRoute,
  isClosed,
  isItemRoute,
  type UserState,
  useIssue,
  useIssueFirstReads,
  useItemLanding,
  useReaderState,
} from "@/data/issue/issue";
import { useIssueWrites } from "@/data/issue/writes";
import { failedTogether } from "@/data/read-join";
import { NotFound } from "@/features/not-found";
import { useSkeleton } from "@/loading/page-skeleton";
import {
  type Arrival,
  type DrawnRoute,
  type IssuePlace,
  issueDiscussionHref,
  issuePlace,
  useArrival,
  useIssueRoute,
  useOpenIssuePart,
} from "@/navigation/issue-address";
import { AddressRedirect } from "@/navigation/page-link";
import { useDocumentTitle, useMarginDrawer } from "@/upstream/shell";
import { ItemMatchList } from "@/upstream/widgets/item-matches";
import { DiscussionView } from "./discussion";
import { FilesView } from "./files";
import { IssueCrumbs, IssueHeader } from "./header";
import { DocumentHolder } from "./held-document";
import { OverviewView } from "./overview";
import { IssuePanel } from "./panel";
import { ProgressView } from "./progress";
import { ItemMissing, ReadFailed } from "./states";
import { useIssueCommands } from "./use-issue-commands";
import { useViewPlace, ViewPane } from "./view-pane";

/** The new issue page: the header with its four views, the view, and the panel of properties and
 *  comments. */
export function IssueView(): ReactNode {
  const route = useIssueRoute();
  if (route === undefined) return <NotFound />;
  // Upstream's outline page lists the threads at an address of their own.
  if (route.kind === "threads")
    return <AddressRedirect to={issueDiscussionHref(route.key, false)} />;
  // Another issue starts afresh; another view of the same issue keeps what is drawn.
  return <IssueRead key={route.key} route={route} />;
}

/** An address that opened a place in the issue, at one arrival there. */
interface Landed extends Arrival {
  readonly route: DrawnRoute;
}

/** The last address that opened a place, which stays drawn while an item's address is looked up or
 *  sent on to where the item stands. */
function useLanded(route: DrawnRoute, landing: ReturnType<typeof useItemLanding>) {
  const here = useArrival();
  const [landed, setLanded] = useState<Landed | undefined>(undefined);
  const opens = landing === undefined || landing.kind === "turn";
  if (opens && landed?.arrival !== here.arrival) setLanded({ ...here, route });
  return landed;
}

function IssueRead({ route }: { route: DrawnRoute }): ReactNode {
  useIssueFirstReads(route.key);
  const issue = useIssue(route.key);
  const reader = useReaderState();
  const landing = useItemLanding(route, issue.state === "ready" ? issue.data : undefined);
  const landed = useLanded(route, landing);
  const failed = failedTogether([issue, reader]);
  const waiting =
    failed === undefined &&
    (issue.state !== "ready" ||
      reader.state !== "ready" ||
      (landing?.kind === "pending" && landed === undefined));
  const skeleton = useSkeleton(waiting);
  // A failure waits out the skeleton as an answer does (ES8).
  if (failed !== undefined && !skeleton) return <ReadFailed fault={failed} noun={route.key} />;
  if (issue.state !== "ready" || reader.state !== "ready" || waiting || skeleton) {
    return (
      <RecordSkeleton
        boxes={skeleton}
        breadcrumb={<IssueCrumbs issueKey={route.key} />}
        label={`Loading ${route.key}`}
        panelWidth="discussion"
      />
    );
  }
  if (landing?.kind === "ambiguous" && isItemRoute(route)) {
    return <ItemMatchList candidates={landing.candidates} route={route} />;
  }
  if (landing?.kind === "missing") return <ItemMissing issueKey={route.key} noun={route.kind} />;
  if (landing?.kind === "unavailable") {
    return (
      <ReadFailed fault={{ retry: landing.retry, retrying: false }} noun={`this ${route.kind}`} />
    );
  }
  return (
    <>
      {landing?.kind === "redirect" || landing?.kind === "rewrite" ? (
        <AddressRedirect to={landing.to} />
      ) : null}
      {landed === undefined ? null : (
        <IssueRecord issue={issue.data} landed={landed} reader={reader.data} />
      )}
    </>
  );
}

/** What each view takes: the issue, and what the address opens. */
export interface IssueViewProps {
  readonly issue: IssueDetails;
  readonly route: IssueRoute;
  readonly place: IssuePlace;
  readonly shown: boolean;
}

function IssueRecord({
  issue,
  landed: { arrival, onItem, route },
  reader,
}: {
  issue: IssueDetails;
  landed: Landed;
  reader: UserState;
}): ReactNode {
  const body = useRef<HTMLDivElement>(null);
  const writes = useIssueWrites(issue, reader);
  const place = issuePlace(route, documentRoleAt(route, issue));
  const drawer = useMarginDrawer();
  const editing = useIssueCommands({
    closed: isClosed(issue),
    openPart: useOpenIssuePart(issue.key),
    showProperties: () => drawer?.setOpen(false),
    writes,
  });
  useDocumentTitle(`${issue.key} · ${issue.title} · Dispatch`);
  useViewPlace(body, place.view, onItem ? undefined : place.section, arrival);
  const view = (name: IssuePlace["view"]): IssueViewProps => ({
    issue,
    place,
    route,
    shown: place.view === name,
  });
  return (
    <RecordView
      bodyRef={body}
      header={<IssueHeader editing={editing} issue={issue} view={place.view} writes={writes} />}
      panel={
        <IssuePanel
          arrival={arrival}
          editing={editing}
          issue={issue}
          place={place}
          writes={writes}
        />
      }
      panelWidth="discussion"
    >
      <DocumentHolder>
        <ViewPane shown={place.view === "overview"}>
          <OverviewView {...view("overview")} />
        </ViewPane>
        <ViewPane shown={place.view === "progress"}>
          <ProgressView {...view("progress")} />
        </ViewPane>
        <ViewPane shown={place.view === "discussion"}>
          <DiscussionView {...view("discussion")} reader={reader} />
        </ViewPane>
        <ViewPane shown={place.view === "files"}>
          <FilesView {...view("files")} />
        </ViewPane>
      </DocumentHolder>
    </RecordView>
  );
}
