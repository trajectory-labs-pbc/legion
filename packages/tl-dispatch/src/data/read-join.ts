import { failureOf, type Read } from "@/data/read";

type FailedRead<E> = Extract<Read<unknown, E>, { state: "error" }>;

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
