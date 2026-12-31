// Registers upstream's kinds of writes before anything renders, so a kept write finds its kind.
import "@/upstream/write-kinds";
import { notifyManager } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { readRetry } from "@/data/read";
import { drawsMarkdown } from "@/navigation/page";
import { createRouteTree } from "@/navigation/route-tree";
import { AuthGate } from "@/shell/auth-gate";
import {
  APP_QUERY_DEFAULTS,
  DispatchQueryClient,
  exposeQueryActivity,
  oneTaskNotifications,
  TEST_HOOKS,
} from "@/upstream/api";
import { ForkView } from "@/upstream/mark";
import { ErrorBoundary, warmMarkdownRenderer } from "@/upstream/shell";

import { AppProviders } from "./providers";
import { pages } from "./routes";

// Each task's query notifications are told together, so React batches the updates they force.
const notifications = oneTaskNotifications();
notifyManager.setScheduler(notifications);

/** Starts the code the first page draws with, while the sign-in check is out. */
function preloadPageAt(pathname: string): void {
  createRouteTree(pages).pageAt(pathname)?.route.preload?.();
  // A failed load is tried again, and shown, where the page first draws Markdown.
  if (drawsMarkdown(pathname)) void warmMarkdownRenderer().catch(() => undefined);
}

/** Draws the app in `root`. `stop` takes it down again. */
export function start(root: HTMLElement): { stop(): void } {
  // Upstream's page client (its api/query-client.ts): never two requests in flight for one read,
  // and a search past the server's bound is sent again only when the reader asks. The defaults
  // set its retry wait and its 30 s stale time; `readRetry` never asks a refused read again.
  const queryClient = new DispatchQueryClient({
    defaultOptions: { queries: { ...APP_QUERY_DEFAULTS, retry: readRetry } },
  });
  // The browser tests read when the page's own work is done; a deployed build leaves this out.
  if (TEST_HOOKS) exposeQueryActivity(queryClient, notifications.queued);
  preloadPageAt(window.location.pathname);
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
