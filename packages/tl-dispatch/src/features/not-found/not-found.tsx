// The header row alone: the tabs' code (`@/parts/view-header`) stays out of the entry, which draws this.
import { ViewHeader } from "@legion/ui/blocks/view-header";
import { Button } from "@legion/ui/components/button";
import { Text } from "@legion/ui/components/text";
import type { ReactNode } from "react";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { useDocumentTitle } from "@/upstream/shell";

/** Shown at an address that opens no page, and at a page this Dispatch does not serve: the frame
 *  every page has, its header naming the miss, and one way back on the gutter. */
export function NotFound(): ReactNode {
  useDocumentTitle("Not found · Dispatch");
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ViewHeader title="Page not found" />
      <div className="flex flex-col items-start gap-3 px-gutter py-6">
        <Text render={<p />} tone="muted">
          That link doesn't match a page in Dispatch.
        </Text>
        <Button render={<PageLink page={routes.inbox.home} />} size="sm" variant="outline">
          Back to inbox
        </Button>
      </div>
    </div>
  );
}
