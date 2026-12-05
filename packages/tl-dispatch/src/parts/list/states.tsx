import { ReadBoundary } from "@legion/ui/blocks/read-boundary";
import { ErrorState } from "@legion/ui/blocks/states";
import { isDrawn } from "@legion/ui/lib/utils";
import { Button } from "@legion/ui/ui/button";
import type { ReactNode } from "react";

import type { Read, ReadFault } from "@/data/read";
import { lineOf, useFailureFocus } from "@/data/read-failure";
import { useSkeleton } from "@/loading/page-skeleton";

/** A list's read as the list shows it: loading while the read is out and while its skeleton is
 *  held, with `skeleton` saying whether the skeleton shows. */
export type HeldRead<T> =
  | { readonly state: "loading"; readonly skeleton: boolean }
  | Exclude<Read<T>, { state: "loading" }>;

/**
 * The list's read as the list shows it. A loading list draws nothing for 200 ms, then its
 * skeleton, held as rule ES4 says; the read stays loading while the skeleton is held, so what
 * reads the list sees no row the list has not drawn.
 */
export function useHeldRead<T>(read: Read<T>): HeldRead<T> {
  const skeleton = useSkeleton(read.state === "loading");
  return skeleton || read.state === "loading" ? { state: "loading", skeleton } : read;
}

/** What a list's failure says: its sentence, and the noun its title names. */
export interface ListFailureWords {
  description: string;
  /** As `lineOf` names the list: "your inbox", "the issues". */
  noun: string;
}

/**
 * The list's failed read, announced, with its Retry when another read can help. A refusal that
 * answers the Retry hands the focus the Retry had to the title.
 */
function ListFailed({ fault, words }: { fault: ReadFault; words: ListFailureWords }): ReactNode {
  const { box, retry } = useFailureFocus<HTMLSpanElement>(fault, { inset: true });
  return (
    <ErrorState
      action={
        fault.retry === undefined ? undefined : (
          <Button
            loading={fault.retrying}
            onClick={fault.retry}
            ref={retry}
            size="sm"
            variant="outline"
          >
            Retry
          </Button>
        )
      }
      description={words.description}
      title={<span {...box}>{lineOf(fault, words.noun)}</span>}
    />
  );
}

/**
 * The list's part for its read, as `useHeldRead` gives it: `skeleton` while it loads, its
 * failure, `empty` when it draws something, else the rows. No `empty` is a list with rows, or
 * one that does not say it is empty.
 */
export function ListBoundary({
  read,
  skeleton,
  failure,
  empty,
  children,
}: {
  read: HeldRead<unknown>;
  skeleton: ReactNode;
  failure: ListFailureWords;
  empty?: ReactNode;
  children: ReactNode;
}): ReactNode {
  const state =
    read.state === "loading"
      ? "loading"
      : read.state === "error"
        ? "failed"
        : isDrawn(empty)
          ? "empty"
          : "ready";
  return (
    <ReadBoundary
      empty={empty}
      failed={read.state === "error" ? <ListFailed fault={read} words={failure} /> : null}
      loading={read.state === "loading" && read.skeleton ? skeleton : null}
      state={state}
    >
      {children}
    </ReadBoundary>
  );
}
