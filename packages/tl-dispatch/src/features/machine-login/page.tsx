import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect } from "react";
import { readFailureOf } from "@/data/read-failure";
import { lazyNamed } from "@/loading/lazy-named";
import { PageFallback } from "@/loading/page-skeleton";
import { credentialCapabilitiesQuery, machineLoginsQuery } from "@/upstream/queries";

const loadPage = () => import("./machine-login-page");
const MachineLoginPage = lazyNamed(loadPage, "MachineLoginPage");
const MachineLoginFault = lazyNamed(loadPage, "MachineLoginFault");
const NotFound = lazyNamed(() => import("@/features/not-found"), "NotFound");

/** Served only while the broker still serves the device grant; a skeleton while that answer is out. */
export function MachineLoginRoute(): ReactNode {
  const capabilities = useQuery(credentialCapabilitiesQuery());
  const queryClient = useQueryClient();
  // The page's code and its logins list load beside the read; a failed load fails again, shown,
  // on mount.
  useEffect(() => {
    void loadPage().catch(() => undefined);
    void queryClient.prefetchQuery(machineLoginsQuery());
  }, [queryClient]);
  const fault = readFailureOf(capabilities);
  if (fault !== undefined) return <MachineLoginFault fault={fault} />;
  if (capabilities.data === undefined) return <PageFallback />;
  return capabilities.data.machine_code_page === true ? <MachineLoginPage /> : <NotFound />;
}
