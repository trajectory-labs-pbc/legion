import { EmptyState } from "@legion/ui/blocks/states";
import { cn } from "cn";
import { InboxIcon } from "lucide-react";
import { type ComponentType, type ReactNode, useState } from "react";

import { type CommandState, defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { useRegisterCommands } from "@/commands/use-register-commands";
import { credentialsHoldEmptyList } from "@/data/inbox/empty-list";
import { foldedAtFirst, type InboxList, useInboxList } from "@/data/inbox/list";
import {
  type CredentialPendingRow,
  credentialRequestsOf,
  type InboxRow,
  useCredentialRequests,
  useInboxAsks,
} from "@/data/inbox/reads";
import { type InboxListRow, rowFacts, rowIssueKey } from "@/data/inbox/row";
import { useSecretRequests } from "@/data/inbox/secret-requests";
import { useSession } from "@/data/session";
import { useInboxAddress, useInboxItem, usePageNavigate } from "@/navigation/hooks";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { ViewHeader } from "@/parts/view-header";
import { READING_PANE_QUERY, useMediaQuery } from "@/upstream/shell";
import { emptyList } from "./empty-list";
import { InboxGroups, type ListCursor } from "./list";
import { InboxListBoundary } from "./list-states";
import { InboxPane } from "./pane";
import { SecretRequests } from "./secret-requests";

const TABS = [
  { label: "Inbox", link: <PageLink page={routes.inbox.home} />, current: true },
  { label: "Answered by you", link: <PageLink page={routes.inbox.answers} />, current: false },
];

/** Upstream's parts that the Inbox draws until it rebuilds them. The page hands them over, since
 *  only the page reads the seam's views. */
export interface UpstreamInboxParts {
  BlockedOnYou: ComponentType<{
    asks: readonly InboxRow[];
    credentialRequests?: readonly CredentialPendingRow[];
    viewer: string | undefined;
  }>;
}

/** The list's rows in the order the keys walk them: the rows of each open group. */
function walkOrder(list: InboxList | undefined, folded: ReadonlySet<string>) {
  const rows = new Map<string, InboxListRow>();
  for (const group of list?.groups ?? []) {
    if (folded.has(group.key)) continue;
    for (const row of group.rows) rows.set(rowFacts(row).id, row);
  }
  return rows;
}

interface ListActions {
  move: (step: 1 | -1) => void;
  open: (() => void) | undefined;
  close: (() => void) | undefined;
  openPage: (() => void) | undefined;
}

const off = (run: (() => void) | undefined): CommandState => ({
  enabled: run !== undefined,
  run: () => run?.(),
});

const useListActions = defineActions(appCatalog, "inbox", (actions: ListActions) => ({
  next: { run: () => actions.move(1) },
  previous: { run: () => actions.move(-1) },
  open: off(actions.open),
  close: off(actions.close),
  "open-page": off(actions.openPage),
}));

/** The row the pane shows, kept while an answer takes it out of the list, with where it stood. */
interface Shown {
  row: InboxListRow;
  index: number;
}

/**
 * The Inbox: the header, Blocked on you, the secret requests, and the list of the address with
 * its groups. A click or Enter opens a row in the reading pane beside the list from 1280 px, and
 * in a 480 px peek over the list below that; `j` and `k` move the highlight, and the pane follows.
 */
export function InboxView({ parts: { BlockedOnYou } }: { parts: UpstreamInboxParts }): ReactNode {
  const address = useInboxAddress();
  const list = useInboxList(address);
  const asks = useInboxAsks();
  const requests = credentialRequestsOf(useCredentialRequests());
  const secrets = useSecretRequests();
  const session = useSession();
  const navigate = usePageNavigate();
  const paneBeside = useMediaQuery(READING_PANE_QUERY);
  const [item, openItem] = useInboxItem();
  const [highlighted, setHighlighted] = useState<string>();
  const [folds, setFolds] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [shown, setShown] = useState<Shown>();

  const data = list.state === "ready" ? list.data : undefined;
  const folded = new Set(
    (data?.groups ?? [])
      .map((group) => group.key)
      .filter((key) => folds.get(key) ?? foldedAtFirst(key))
  );
  const rows = walkOrder(data, folded);
  const order = [...rows.keys()];
  const openRow = item === undefined ? undefined : rows.get(item);
  const openIndex = item === undefined ? -1 : order.indexOf(item);
  // An answered row leaves the list at once; the pane keeps it until the answer lands.
  if (
    openRow !== undefined &&
    (shown === undefined || rowFacts(shown.row).id !== item || shown.index !== openIndex)
  ) {
    setShown({ row: openRow, index: openIndex });
  }
  const paneRow =
    openRow ?? (shown !== undefined && rowFacts(shown.row).id === item ? shown.row : undefined);

  const open = (id: string) => {
    setHighlighted(id);
    openItem(id);
  };
  const cursor: ListCursor = {
    highlighted,
    open: item,
    onHighlight: setHighlighted,
    onOpen: open,
    folded,
    onFold: (key, fold) => setFolds((current) => new Map(current).set(key, fold)),
  };
  const issueKey = paneRow === undefined ? undefined : rowIssueKey(paneRow);
  useRegisterCommands(
    appCatalog,
    "inbox",
    useListActions({
      move: (step) => {
        const from = order.indexOf(highlighted ?? item ?? "");
        const next = order[from === -1 ? (step === 1 ? 0 : order.length - 1) : from + step];
        if (next === undefined) return;
        setHighlighted(next);
        // The open pane follows the highlight.
        if (item !== undefined) openItem(next);
      },
      open: highlighted === undefined ? undefined : () => open(highlighted),
      close: item === undefined ? undefined : () => openItem(undefined),
      openPage:
        issueKey === undefined
          ? undefined
          : () => navigate(routes.issue.issue, { params: { key: issueKey } }),
    })
  );
  // Once the answer lands, the row below takes the answered row's place, else the row above.
  const onAnswered = () => {
    const at = shown?.index ?? 0;
    const next = order[at] ?? order[at - 1];
    if (next === undefined) openItem(undefined);
    else open(next);
  };

  const empty =
    data !== undefined && data.groups.length === 0
      ? emptyList({
          address,
          words: data.words,
          viewer: data.viewer,
          agentName: data.agentName,
          credentialsHold: credentialsHoldEmptyList(requests),
        })
      : undefined;
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <ViewHeader tabs={TABS} title="Inbox" />
      <div className="relative flex min-h-0 flex-1">
        <div className="min-h-0 min-w-75 flex-1 overflow-y-auto">
          {/* Hidden while it draws nothing, so no empty gutter sits above the list. */}
          {address.agent === undefined && address.show !== "dismissed" ? (
            <div className="px-gutter py-3 [&:not(:has(>[data-upstream-view]>*))]:hidden [&>[data-upstream-view]>*]:m-0">
              <BlockedOnYou
                asks={asks.state === "ready" ? asks.data : []}
                credentialRequests={requests.requests}
                viewer={session.state === "ready" ? session.data.login : undefined}
              />
            </div>
          ) : null}
          {secrets.state === "ready" ? (
            <SecretRequests now={new Date(data?.now ?? Date.now())} requests={secrets.data} />
          ) : null}
          {address.show === "dismissed" ? null : (
            <InboxListBoundary
              empty={
                empty === undefined ? null : (
                  <EmptyState
                    description={empty.sentence}
                    icon={<InboxIcon />}
                    title={empty.title}
                  />
                )
              }
              read={list}
            >
              {data === undefined ? null : (
                <InboxGroups cursor={cursor} grouping={address.group} list={data} />
              )}
            </InboxListBoundary>
          )}
        </div>
        {paneRow === undefined ? null : (
          <div
            className={cn(
              "flex min-h-0 border-l border-border",
              paneBeside
                ? "w-3/5 shrink-0"
                : "absolute inset-y-0 right-0 z-20 w-120 max-w-full shadow-popover"
            )}
          >
            <InboxPane onAnswered={onAnswered} row={paneRow} />
          </div>
        )}
      </div>
    </section>
  );
}
