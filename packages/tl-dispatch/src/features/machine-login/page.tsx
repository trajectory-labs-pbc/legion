import { hashKey, queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect } from "react";
import { ReadFailure, useReadFailure } from "@/data/read-failure";
import { NotFound } from "@/features/not-found";
import { loadNamed } from "@/loading/lazy-named";
import { PageSkeleton, useSkeleton } from "@/loading/page-skeleton";
import { credentialCapabilitiesQuery, machineLoginsQuery } from "@/upstream/queries";

/**
 * The page's code, kept in the query cache so a revisit draws the page at once; once loaded,
 * nothing loads it again. A failed load is asked for again when the route mounts again or the
 * capabilities are read again.
 */
const pageCodeQuery = queryOptions({
  queryKey: ["tl-dispatch", "machine-login-page-code"],
  queryFn: () => loadNamed(() => import("./machine-login-page"), "MachineLoginPage"),
  gcTime: Number.POSITIVE_INFINITY,
  staleTime: "static",
  retry: false,
});

const capabilitiesHash = hashKey(credentialCapabilitiesQuery().queryKey);

/**
 * Each new capabilities read (Retry, the tab's return, a reconnect, a refresh) also asks again for
 * a failed page code, as the read starts, so no render sees the old failure.
 */
function useRetryFailedCodeOnCapabilitiesRead(refetch: () => Promise<unknown>): void {
  const queryClient = useQueryClient();
  useEffect(
    () =>
      queryClient.getQueryCache().subscribe((event) => {
        if (event.type !== "updated" || event.action.type !== "fetch") return;
        if (event.query.queryHash !== capabilitiesHash) return;
        if (queryClient.getQueryState(pageCodeQuery.queryKey)?.status === "error") void refetch();
      }),
    [queryClient, refetch]
  );
}

/**
 * Served only while the broker still serves the device grant. One skeleton covers both waits,
 * the capabilities answer and the page's code, so nothing suspends into the outlet after it.
 */
export function MachineLoginRoute(): ReactNode {
  const capabilities = useQuery(credentialCapabilitiesQuery());
  const code = useQuery(pageCodeQuery);
  const queryClient = useQueryClient();
  // The logins list loads beside the read.
  useEffect(() => {
    void queryClient.prefetchQuery(machineLoginsQuery());
  }, [queryClient]);
  useRetryFailedCodeOnCapabilitiesRead(code.refetch);
  const fault = useReadFailure(capabilities);
  const served = capabilities.data?.machine_code_page === true;
  // A query with no data goes back to pending when it loads again, so a refetch drops the failure.
  const waiting =
    fault === undefined && (capabilities.data === undefined || (served && code.isPending));
  const skeleton = useSkeleton(waiting);
  // A failed code load is the page's error only where the page is served, and it shows at once.
  if (served && code.isError) throw code.error;
  if (skeleton) return <PageSkeleton />;
  // A 404 of the page's own read: the server has no machine login page.
  if (fault?.refusal === "not-found") return <NotFound />;
  if (fault !== undefined) {
    return (
      <div className="max-w-180">
        <ReadFailure fault={fault} noun="the machine login page" size="default" />
      </div>
    );
  }
  if (!served) return capabilities.data === undefined ? null : <NotFound />;
  return code.data === undefined ? null : <code.data />;
}
