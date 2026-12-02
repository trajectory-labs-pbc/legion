// Registers upstream's kinds of writes before anything renders, so a kept write finds its kind.
import "@/upstream/write-kinds";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { readRetry } from "@/data/read";
import { AuthGate } from "@/shell/auth-gate";
import { APP_QUERY_DEFAULTS, DispatchQueryClient } from "@/upstream/api";
import { ForkView } from "@/upstream/mark";
import { ErrorBoundary } from "@/upstream/shell";

import { AppProviders } from "./providers";

/** Every query's options: upstream's defaults, with `readRetry` as the retry policy. */
export const APP_QUERIES = { ...APP_QUERY_DEFAULTS, retry: readRetry };

/** Draws the app in `root`. `stop` takes it down again. */
export function start(root: HTMLElement): { stop(): void } {
  // Upstream's page client (its api/query-client.ts): never two requests in flight for one read,
  // and a search past the server's bound is sent again only when the reader asks.
  const queryClient = new DispatchQueryClient({ defaultOptions: { queries: APP_QUERIES } });
  const app = createRoot(root);
  app.render(
    <StrictMode>
      <AppProviders client={queryClient}>
        <ErrorBoundary region="Dispatch">
          <ForkView>
            <AuthGate />
          </ForkView>
        </ErrorBoundary>
      </AppProviders>
    </StrictMode>
  );
  return { stop: () => app.unmount() };
}
