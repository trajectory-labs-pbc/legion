import { ErrorState } from "@legion/ui/blocks/states";
import { Button } from "@legion/ui/components/button";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect } from "react";
import { readFailureOf } from "@/data/read-failure";
import { NotFound } from "@/features/not-found";
import { lazyNamed } from "@/loading/lazy-named";
import { PageFallback } from "@/loading/page-skeleton";
import { credentialCapabilitiesQuery, machineLoginsQuery } from "@/upstream/queries";
import { MachineLoginFrame } from "./frame";

const loadPage = () => import("./machine-login-page");
const MachineLoginPage = lazyNamed(loadPage, "MachineLoginPage");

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
  if (fault !== undefined) {
    return (
      <MachineLoginFrame>
        <ErrorState
          action={
            <Button loading={fault.retrying} onClick={fault.retry} size="sm" variant="outline">
              Retry
            </Button>
          }
          description="Dispatch did not say whether it serves it."
          title="Could not load the machine login page."
        />
      </MachineLoginFrame>
    );
  }
  if (capabilities.data === undefined) return <PageFallback />;
  return capabilities.data.machine_code_page === true ? <MachineLoginPage /> : <NotFound />;
}
