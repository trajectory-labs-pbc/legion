import { failureOf, type Read } from "@/data/read";

/** A read that failed, as a view draws it. */
type FailedRead<E> = Extract<Read<unknown, E>, { state: "error" }>;

/**
 * What `reads` show together when any of them failed, ranked by `failureOf`. A Retry asks each
 * failed read that a second try can clear again, and is busy only while one of those is out.
 */
export function failedTogether<E>(reads: readonly Read<unknown, E>[]): FailedRead<E> | undefined {
  const failed = reads.filter((read) => read.state === "error");
  if (failed.length === 0) return undefined;
  const kinds = failed.map((read) => read.refusal ?? "retryable");
  const failure = failureOf(kinds);
  const base = { state: "error", error: failed[kinds.indexOf(failure)].error } as const;
  if (failure !== "retryable") {
    return { ...base, retrying: failed.some((read) => read.retrying), refusal: failure };
  }
  return {
    ...base,
    retrying: failed.some((read) => read.retry !== undefined && read.retrying),
    retry: () => {
      for (const read of failed) read.retry?.();
    },
  };
}
