import { type QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { NavigationProvider } from "@/navigation/provider";
import { RouteProvider } from "@/navigation/route-tree";
import { DeploymentResilience, KeepNewIssuePage } from "@/upstream/shell";

import { pages } from "./routes";

export function AppProviders({ client, children }: { client: QueryClient; children: ReactNode }) {
  return (
    <QueryClientProvider client={client}>
      <NavigationProvider>
        <RouteProvider pages={pages}>
          <DeploymentResilience />
          <KeepNewIssuePage>{children}</KeepNewIssuePage>
        </RouteProvider>
      </NavigationProvider>
    </QueryClientProvider>
  );
}
