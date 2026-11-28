import { Alert, AlertAction, AlertTitle } from "@legion/ui/components/alert";
import { Button } from "@legion/ui/components/button";
import type { UseQueryResult } from "@tanstack/react-query";
import { useRef } from "react";

import { type Failure, failureOf, type ReadFault, refusalOf, useKeptFailures } from "@/data/read";
import { useFocusHandOff } from "@/upstream/data-hooks";

/** A failed read as a part shows it; `refresh` when it failed under the rows it still shows. */
type ShownFault = ReadFault & { readonly refresh?: true };

/**
 * The reads that failed with nothing to show, if any; the failure stays while their Retry runs,
 * kept by place through `useKeptFailures`. Every render passes the same reads in the same places,
 * each place always the same query, `undefined` for a read left out.
 */
export function useReadFailure(
  ...reads: readonly (UseQueryResult<unknown> | undefined)[]
): ReadFault | undefined {
  const failures = useKeptFailures<Failure>(
    reads.map((read) => {
      if (read === undefined || read.data !== undefined) return undefined;
      const failure = read.error === null ? undefined : (refusalOf(read.error) ?? "retryable");
      return { failure, out: read.fetchStatus !== "idle" };
    })
  );
  const failed = failures.filter((failure) => failure !== undefined);
  if (failed.length === 0) return undefined;
  const retrying = reads.some(
    (read, index) => failures[index] !== undefined && read?.fetchStatus !== "idle"
  );
  const failure = failureOf(failed);
  if (failure !== "retryable") return { refusal: failure, retrying };
  return {
    retrying,
    // Every read is asked again, so what they make together comes from one round.
    retry: () => {
      for (const read of reads) void read?.refetch();
    },
  };
}

/** A read whose refresh failed under what it shows, if so; the failure stays while its Retry runs. */
export function refreshFailureOf(read: UseQueryResult<unknown>): ShownFault | undefined {
  if (!read.isRefetchError) return undefined;
  const refusal = refusalOf(read.error);
  const retrying = read.fetchStatus !== "idle";
  if (refusal !== undefined) return { refusal, retrying, refresh: true };
  return { retrying, retry: () => void read.refetch(), refresh: true };
}

/** What a failed read says of `noun`. */
export function lineOf(fault: ShownFault, noun: string): string {
  const refresh = fault.refresh === true;
  switch (fault.refusal) {
    case "forbidden":
      return refresh ? `Could not refresh ${noun}: access refused.` : `You cannot see ${noun}.`;
    case "not-found":
      return refresh ? `Could not refresh ${noun}: not found.` : `Could not find ${noun}.`;
    default:
      return refresh ? `Could not refresh ${noun}.` : `Could not load ${noun}.`;
  }
}

/**
 * Where a failure's focus goes: spread `box` on the element that names the failure and give
 * `retry` to its Retry, so a refusal that answers the Retry hands the focus the Retry had to it.
 * Pass `inset` when the element sits inside a box that hides what overflows it, such as a
 * truncating heading, so the ring is drawn inside the element.
 */
export function useFailureFocus<T extends HTMLElement>(fault: ReadFault, inset = false) {
  const box = useRef<T>(null);
  const retry = useFocusHandOff(() => box.current);
  return {
    box: {
      className: inset
        ? "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        : "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
      ref: box,
      tabIndex: fault.refusal === undefined ? undefined : -1,
    },
    retry,
  };
}

/**
 * A failed read, announced: Retry, which keeps the focus while it runs, or no Retry for a refusal.
 * A refusal that answers a Retry takes the focus the Retry had.
 */
export function ReadFailure({
  fault,
  noun,
  size = "compact",
}: {
  fault: ShownFault;
  noun: string;
  /** `default` where the failure stands for a whole page. */
  size?: "default" | "compact";
}) {
  const { box, retry } = useFailureFocus<HTMLDivElement>(fault);
  const refused = fault.refusal !== undefined;
  return (
    <Alert {...box} size={size} variant="danger">
      <AlertTitle>{lineOf(fault, noun)}</AlertTitle>
      {refused ? null : (
        <AlertAction>
          <Button
            loading={fault.retrying}
            onClick={fault.retry}
            ref={retry}
            size={size === "compact" ? "xs" : "sm"}
            variant="outline"
          >
            Retry
          </Button>
        </AlertAction>
      )}
    </Alert>
  );
}
