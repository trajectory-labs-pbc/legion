import { GroupHeader } from "@legion/ui/blocks/group-header";
import { ListRow } from "@legion/ui/blocks/list-row";
import { Badge } from "@legion/ui/components/badge";
import { Button } from "@legion/ui/components/button";
import { Collapsible, CollapsibleContent } from "@legion/ui/components/collapsible";
import { Time } from "@legion/ui/components/time";
import { KeyRoundIcon, MonitorIcon, SquareArrowOutUpRightIcon } from "lucide-react";
import type { ReactNode } from "react";

import type { SecretRequest } from "@/data/inbox/secret-requests";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";

/** Where a request is decided: the broker's page in a new tab, or the machine login page. */
function Review({ request }: { request: SecretRequest }): ReactNode {
  if (request.expired) return <Badge variant="muted">Expired</Badge>;
  if (request.machine) {
    return (
      <Button render={<PageLink page={routes["machine-login"].machine} />} size="sm">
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
    >
      Review on the broker
      <SquareArrowOutUpRightIcon aria-hidden data-icon="inline-end" />
      <span className="sr-only">(opens in a new tab)</span>
    </Button>
  );
}

/** The credential requests waiting on the reader, above the list, each a row of the list's kind. */
export function SecretRequests({
  requests,
  now,
}: {
  requests: readonly SecretRequest[];
  now: Date;
}): ReactNode {
  if (requests.length === 0) return null;
  return (
    <Collapsible defaultOpen>
      <GroupHeader count={requests.length} title="Secret requests" />
      <CollapsibleContent>
        {requests.map((request) => {
          const Icon = request.machine ? MonitorIcon : KeyRoundIcon;
          return (
            <ListRow
              description={request.agent ?? "No session named"}
              descriptionEnd={<Time now={now} value={request.at} />}
              end={
                // Above the row's click area, so the pointer reaches the link.
                <span className="relative flex">
                  <Review request={request} />
                </span>
              }
              key={request.id}
              leading={<Icon aria-hidden className="size-4 text-muted-foreground" />}
              title={request.name}
            />
          );
        })}
      </CollapsibleContent>
    </Collapsible>
  );
}
