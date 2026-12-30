import { type QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { NavigationProvider } from "@/navigation/provider";
import { RouteProvider } from "@/navigation/route-tree";
import {
  DeploymentResilience,
  KeepIssueParameter,
  KeepNewIssuePage,
  THREADS_TAB,
} from "@/upstream/shell";

import { pages } from "./routes";

/**
 * What every screen of the app sits in: its reads, its router, its pages and the deploy watch.
 * Under an issue's address with `?issue_page=new`, every move and link to another of that issue's
 * addresses keeps it (`KeepNewIssuePage`), and so does `?threads=1`, which draws the Threads tab.
 */
export function AppProviders({ client, children }: { client: QueryClient; children: ReactNode }) {
  return (
    <QueryClientProvider client={client}>
      <NavigationProvider>
        <RouteProvider pages={pages}>
          <DeploymentResilience />
          <KeepNewIssuePage>
            <KeepIssueParameter {...THREADS_TAB}>{children}</KeepIssueParameter>
          </KeepNewIssuePage>
        </RouteProvider>
      </NavigationProvider>
    </QueryClientProvider>
  );
}
