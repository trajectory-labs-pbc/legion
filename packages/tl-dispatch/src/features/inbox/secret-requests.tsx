import { ListRow, ListRowDisc } from "@legion/ui/blocks/list-row";
import { ListView } from "@legion/ui/blocks/list-view";
import { Badge } from "@legion/ui/components/badge";
import { Button, type ButtonProps } from "@legion/ui/components/button";
import { Time } from "@legion/ui/components/time";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import {
  KeyRoundIcon,
  LogInIcon,
  type LucideIcon,
  MonitorIcon,
  SquareArrowOutUpRightIcon,
  XIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { type SecretRequest, useDismissSecretRequest } from "@/data/inbox/secret-requests";
import type { Read } from "@/data/read";
import { ReadFailure } from "@/data/read-failure";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { useFoldGroups } from "@/parts/fold-group";
import { MD_VIEWPORT_QUERY, useMediaQuery } from "@/upstream/shell";

/** A request's action: its words in an outline button, or below 768 px its glyph alone in a 28 px
 *  ghost button, so the name keeps the row's width. There the finger's 44 px is a box drawn round
 *  the button (`data-hit-area`), not its size. */
function Action({
  wide,
  label,
  icon: Icon,
  newTab = false,
  ...props
}: Omit<ButtonProps, "children" | "size" | "variant"> & {
  wide: boolean;
  label: string;
  icon: LucideIcon;
  /** It opens a page in a new tab, which its glyph shows and its name says. */
  newTab?: boolean;
}): ReactNode {
  const tab = newTab ? <span className="sr-only">(opens in a new tab)</span> : null;
  if (!wide) {
    return (
      <Button data-hit-area size="icon-sm" variant="ghost" {...props}>
        <Icon aria-hidden />
        <span className="sr-only">{label}</span>
        {tab}
      </Button>
    );
  }
  return (
    <Button size="sm" variant="outline" {...props}>
      {label}
      {newTab ? <Icon aria-hidden data-icon="inline-end" /> : null}
      {tab}
    </Button>
  );
}

/** Where a request is decided: the broker's page in a new tab, or the machine login page. An
 *  expired one is decided nowhere, so Dismiss is all that is left. */
function Review({
  request,
  onDismiss,
  dismissing,
  wide,
}: {
  request: SecretRequest;
  onDismiss: () => void;
  dismissing: boolean;
  wide: boolean;
}): ReactNode {
  if (request.expired) {
    return (
      <>
        <Badge variant="muted">Expired</Badge>
        <Action icon={XIcon} label="Dismiss" loading={dismissing} onClick={onDismiss} wide={wide} />
      </>
    );
  }
  if (request.machine) {
    if (!request.codePage) return null;
    return (
      <Action
        icon={LogInIcon}
        label="Enter the code"
        render={<PageLink page={routes["machine-login"].machine} />}
        wide={wide}
      />
    );
  }
  if (request.page === null) return null;
  return (
    <Action
      icon={SquareArrowOutUpRightIcon}
      label="Review on the broker"
      newTab
      render={
        // biome-ignore lint/a11y/useAnchorContent: the Button gives the anchor its label
        <a href={request.page} rel="noreferrer" target="_blank" />
      }
      wide={wide}
    />
  );
}

/** One request's row, with its own dismissal and the failure of it under the row. The time and
 *  the action share one line at the row's right, centred on its two lines, the time first. */
function SecretRequestRow({ request, now }: { request: SecretRequest; now: Date }): ReactNode {
  const dismiss = useDismissSecretRequest();
  const wide = useMediaQuery(MD_VIEWPORT_QUERY);
  const Icon = request.machine ? MonitorIcon : KeyRoundIcon;
  return (
    <>
      <ListRow
        description={request.agent ?? "No session named"}
        trailing={
          <>
            <Time now={now} value={request.at} />
            <Review
              dismissing={dismiss.pending}
              onDismiss={() =>
                dismiss.run({ id: request.id, label: `Dismiss expired request ${request.name}` })
              }
              request={request}
              wide={wide}
            />
          </>
        }
        leading={
          <ListRowDisc>
            <Icon aria-hidden className="size-4" />
          </ListRowDisc>
        }
        title={request.name}
      />
      {dismiss.failure === undefined ? null : (
        <p className={cn(textVariants({ size: "caption" }), "px-gutter text-danger")} role="alert">
          {dismiss.failure.text}
        </p>
      )}
    </>
  );
}

/** The requests as a list of one folding group, its fold kept in this browser (LR7). */
function SecretRequestList({
  requests,
  now,
}: {
  requests: readonly SecretRequest[];
  now: Date;
}): ReactNode {
  const folds = useFoldGroups(
    "inbox.secret-requests",
    [{ key: "secret-requests", count: requests.length, title: "Secret requests", rows: requests }],
    (request) => request.id
  );
  return (
    <ListView
      aria-label="Secret requests"
      groups={folds.draw((request) => <SecretRequestRow now={now} request={request} />)}
    />
  );
}

/** The credential requests waiting on the reader, above the list, each a row of the list's kind.
 *  A failed read shows itself with its Retry, since the list holds its empty state for it. */
export function SecretRequests({
  read,
  now,
}: {
  read: Read<readonly SecretRequest[]>;
  now: Date;
}): ReactNode {
  if (read.state === "error") {
    return read.retry === undefined ? null : (
      <div className="px-gutter py-3">
        <ReadFailure fault={read} noun="the secret requests" />
      </div>
    );
  }
  if (read.state !== "ready" || read.data.length === 0) return null;
  return <SecretRequestList now={now} requests={read.data} />;
}
