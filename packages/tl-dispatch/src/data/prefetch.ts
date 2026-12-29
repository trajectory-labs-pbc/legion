import {
  type FetchQueryOptions,
  type QueryClient,
  type QueryKey,
  useQueryClient,
} from "@tanstack/react-query";

export type PrefetchClient = Pick<QueryClient, "prefetchQuery">;

export function prefetchOf<TQueryFnData, TError, TData, TQueryKey extends QueryKey>(
  options: FetchQueryOptions<TQueryFnData, TError, TData, TQueryKey>
): { start(client: PrefetchClient): Promise<void> } {
  return { start: (client) => client.prefetchQuery(options) };
}

export function usePrefetchClient(): PrefetchClient {
  return useQueryClient();
}
