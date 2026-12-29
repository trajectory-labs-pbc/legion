import type { UseQueryResult } from "@tanstack/react-query";
import type { ReadFault } from "./read";
import { useReadFailure } from "./read-failure";

export interface ShellRead<T> {
  readonly data: T | undefined;
  readonly fault: ReadFault | undefined;
}

export function useShellRead<T>(query: UseQueryResult<T>): ShellRead<T> {
  return { data: query.data, fault: useReadFailure(query) };
}
