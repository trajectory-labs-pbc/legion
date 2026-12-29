import { EmptyState, LoadingState } from "@legion/ui/blocks/states";
import { Button } from "@legion/ui/ui/button";
import { Skeleton } from "@legion/ui/ui/skeleton";
import type { ReactNode } from "react";

import type { Read, ReadFault } from "@/data/read";
import { ReadErrorState } from "@/data/read-failure";
import { useSkeleton } from "@/loading/page-skeleton";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";

/** A failed read of the page's or of one of its sections. */
export function ReadFailed({ fault, noun }: { fault: ReadFault; noun: string }): ReactNode {
  return (
    <ReadErrorState
      description={
        fault.refusal === "not-found"
          ? "It does not exist, or you do not have access to it."
          : "Dispatch did not send it."
      }
      fault={fault}
      noun={noun}
    />
  );
}

/** A section's read: still lines while it loads, its failure, or `children` of its data. */
export function SectionRead<T>({
  read,
  noun,
  children,
}: {
  read: Read<T>;
  /** What the failure names, such as "the tasks". */
  noun: string;
  children: (data: T) => ReactNode;
}): ReactNode {
  const skeleton = useSkeleton(read.state === "loading");
  if (read.state === "error") return <ReadFailed fault={read} noun={noun} />;
  if (read.state === "ready" && !skeleton) return children(read.data);
  return skeleton ? (
    <LoadingState label={`Loading ${noun}`}>
      <div className="flex flex-col gap-3 py-2">
        <Skeleton className="h-4 w-3/5" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-2/5" />
      </div>
    </LoadingState>
  ) : null;
}

/** An address that names nothing on the issue. */
export function ItemMissing({ issueKey, noun }: { issueKey: string; noun: string }): ReactNode {
  return (
    <EmptyState
      action={
        <Button
          render={<PageLink page={routes.issue.issue} params={{ key: issueKey }} />}
          size="sm"
          variant="outline"
        >
          Open {issueKey}
        </Button>
      }
      description={`No ${noun} of ${issueKey} has this address. It may have been deleted.`}
      title={`No such ${noun}`}
    />
  );
}
