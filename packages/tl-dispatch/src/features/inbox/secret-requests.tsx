import { ListRow, ListRowDisc } from "@legion/ui/blocks/list-row";
import { ListView } from "@legion/ui/blocks/list-view";
import { Badge } from "@legion/ui/components/badge";
import { Button } from "@legion/ui/components/button";
import { Time } from "@legion/ui/components/time";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { KeyRoundIcon, MonitorIcon, SquareArrowOutUpRightIcon } from "lucide-react";
import type { ReactNode } from "react";

import { type SecretRequest, useDismissSecretRequest } from "@/data/inbox/secret-requests";
import type { Read } from "@/data/read";
import { ReadFailure } from "@/data/read-failure";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { useFoldGroups } from "@/parts/fold-group";

/** Where a request is decided: the broker's page in a new tab, or the machine login page. An
 *  expired one is decided nowhere, so Dismiss is all that is left. */
function Review({
  request,
  onDismiss,
  dismissing,
}: {
  request: SecretRequest;
  onDismiss: () => void;
  dismissing: boolean;
}): ReactNode {
  if (request.expired) {
    return (
      <>
        <Badge variant="muted">Expired</Badge>
        <Button loading={dismissing} onClick={onDismiss} size="sm" variant="outline">
          Dismiss
        </Button>
      </>
    );
  }
  if (request.machine) {
    if (!request.codePage) return null;
    return (
      <Button
        render={<PageLink page={routes["machine-login"].machine} />}
        size="sm"
        variant="outline"
      >
        Enter the code
      </Button>
    );
  }
  if (request.page === null) return null;
  return (
    <Button
      render={
        // biome-ignore lint/a11y/useAnchorContent: the Button gives the anchor its label
        <a href={request.page} rel="noreferrer" target="_blank" />
      }
      size="sm"
      variant="outline"
    >
      Review on the broker
      <SquareArrowOutUpRightIcon aria-hidden data-icon="inline-end" />
      <span className="sr-only">(opens in a new tab)</span>
    </Button>
  );
}

/** One request's row, with its own dismissal and the failure of it under the row. */
function SecretRequestRow({ request, now }: { request: SecretRequest; now: Date }): ReactNode {
  const dismiss = useDismissSecretRequest();
  const Icon = request.machine ? MonitorIcon : KeyRoundIcon;
  return (
    <>
      <ListRow
        description={request.agent ?? "No session named"}
        descriptionEnd={<Time now={now} value={request.at} />}
        end={
          // Above the row's click area, so the pointer reaches the link.
          <span className="relative flex items-center gap-2">
            <Review
              dismissing={dismiss.pending}
              onDismiss={() =>
                dismiss.run({ id: request.id, label: `Dismiss expired request ${request.name}` })
              }
              request={request}
            />
          </span>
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
