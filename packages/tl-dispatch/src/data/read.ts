import {
  type DefaultError,
  hashKey,
  type QueryKey,
  type UseQueryOptions,
  useQuery,
} from "@tanstack/react-query";
import { useState } from "react";

import { ApiError, NO_ROUTE_ROLLING_RELEASE_MESSAGE, queryRetry } from "@/upstream/api";

/** Why asking a read again cannot change its answer: a 403, a 404 or a 400. */
export type Refusal = "forbidden" | "not-found" | "invalid";

/** A read that failed and can be tried again; the failure stays while it is read again. */
export interface RetryableFault {
  /** It is being read again: the failure stays, and its Retry shows it is busy. */
  readonly retrying: boolean;
  readonly retry: () => void;
  readonly refusal?: undefined;
}

/** A read Dispatch refused for good: the reader may not see it, it is gone, or the ask is invalid. */
export interface RefusedFault {
  /** It is being read again, though no Retry of the reader's asked. */
  readonly retrying: boolean;
  readonly retry?: undefined;
  readonly refusal: Refusal;
}

export type ReadFault = RetryableFault | RefusedFault;

/** A read as a view draws it: nothing yet, a failure, or the data. */
export type Read<T, E = DefaultError> =
  | { readonly state: "loading" }
  | ({
      readonly state: "error";
      /** Why it failed; `null` while a Retry of a failure that can be tried again runs. */
      readonly error: E | null;
    } & ReadFault)
  | {
      readonly state: "ready";
      readonly data: T;
      /** Why the last refresh failed, while the data it could not replace stays. */
      readonly refreshError: E | undefined;
    };

export interface ReadOptions<TQueryFnData, T> {
  /** Shapes the data for this reader alone. */
  readonly select?: (data: TQueryFnData) => T;
}

/**
 * Whether a failed read is refused, which decides whether it offers Retry. The 404 the client
 * answers once a route stayed missing through its retries is no refusal: while a release rolls
 * out, another process can answer it. A read's 409 keeps its Retry: the conflict rule is for
 * writes. A 408 and a 429 keep it too: the server may answer once it is less busy. Every 400 is
 * a refusal, though while a release rolls out an older process would refuse a value later added to
 * a query it already parses: no read the app sends does that, and the code cannot tell it apart.
 */
export function refusalOf(error: unknown): Refusal | undefined {
  if (!(error instanceof ApiError)) return undefined;
  if (error.message === NO_ROUTE_ROLLING_RELEASE_MESSAGE) return undefined;
  if (error.status === 400) return "invalid";
  if (error.status === 403) return "forbidden";
  return error.status === 404 ? "not-found" : undefined;
}

/** How a read with nothing to show failed: refused, or able to work on a second try. */
export type Failure = Refusal | "retryable";

/**
 * How failed reads fail together: one that a second try can clear wins, so its Retry shows;
 * otherwise a 403 wins, then a 404, then a 400.
 */
export function failureOf(failures: readonly Failure[]): Failure {
  if (failures.includes("retryable")) return "retryable";
  return (["forbidden", "not-found"] as const).find((kind) => failures.includes(kind)) ?? "invalid";
}

/** A read that failed, as a view draws it. */
type FailedRead<E> = Extract<Read<unknown, E>, { state: "error" }>;

/**
 * What `reads` show together when any of them failed, ranked by `failureOf`. A Retry asks each
 * failed read that a second try can clear again, and is busy only while one of those is out.
 */
export function failedTogether<E>(reads: readonly Read<unknown, E>[]): FailedRead<E> | undefined {
  const failed = reads.filter((read): read is FailedRead<E> => read.state === "error");
  if (failed.length === 0) return undefined;
  const kinds = failed.map((read) => read.refusal ?? "retryable");
  const failure = failureOf(kinds);
  const base = { state: "error", error: failed[kinds.indexOf(failure)].error } as const;
  if (failure !== "retryable") {
    return { ...base, retrying: failed.some((read) => read.retrying), refusal: failure };
  }
  const asked = failed.filter(
    (read): read is FailedRead<E> & RetryableFault => read.refusal === undefined
  );
  return {
    ...base,
    retrying: asked.some((read) => read.retrying),
    retry: () => {
      for (const read of asked) read.retry();
    },
  };
}

/** Every read's retry policy: upstream's, except that it never asks a refused read again by itself. */
export function readRetry(failureCount: number, error: unknown): boolean {
  return refusalOf(error) === undefined && queryRetry(failureCount, error);
}

/** A read with nothing to show in one place: how it failed, whether it is out, which query it is. */
type FailurePlace<F> =
  | { readonly failure: F | undefined; readonly out: boolean; readonly query?: string }
  | undefined;

/**
 * How each place's read last failed, as this view saw it. A refetch clears the error of a read
 * with no data until it answers, so a failure stays while the same query is out again, however
 * often it failed meanwhile; a read this view never saw fail has none while it is out.
 */
export function useKeptFailures<F>(places: readonly FailurePlace<F>[]): readonly (F | undefined)[] {
  const [seen, setSeen] = useState<readonly FailurePlace<F>[]>([]);
  const kept = places.map((place, index) => {
    const before = seen[index];
    if (place?.failure !== undefined || !place?.out || before?.query !== place.query) return place;
    return { ...place, failure: before?.failure };
  });
  if (kept.some((place, index) => place?.failure !== seen[index]?.failure)) setSeen(kept);
  return kept.map((place) => place?.failure);
}

/**
 * Reads `options` as upstream gives them, under their key, so upstream's event refresh and its
 * widgets share the cache entry.
 */
export function useRead<TQueryFnData, TError, TQueryKey extends QueryKey, T = TQueryFnData>(
  options: UseQueryOptions<TQueryFnData, TError, TQueryFnData, TQueryKey>,
  { select }: ReadOptions<TQueryFnData, T> = {}
): Read<T, TError> {
  const query = useQuery<TQueryFnData, TError, T, TQueryKey>({ ...options, select });
  const empty = query.isPending || query.isLoadingError;
  const retrying = query.fetchStatus !== "idle";
  const [error] = useKeptFailures([
    empty
      ? { failure: query.error ?? undefined, out: retrying, query: hashKey(options.queryKey) }
      : undefined,
  ]);
  if (empty) {
    // A view that mounts on a failed read, or moves to one, saw no failure of it yet.
    if (error === undefined) return { state: "loading" };
    const refusal = refusalOf(error);
    return refusal === undefined
      ? { state: "error", error: query.error, retrying, retry: () => void query.refetch() }
      : { state: "error", error, retrying, refusal };
  }
  return {
    state: "ready",
    data: query.data,
    refreshError: query.isRefetchError ? query.error : undefined,
  };
}
