import { prefetchOf } from "@/data/prefetch";
import { lazyNamed } from "@/loading/lazy-named";
import { groupedListLayout, listLayout, recordLayout } from "@/navigation/page";
import { pageRoute } from "@/navigation/page-route";
import { routes } from "@/navigation/routes";
import type { AppPage } from "@/shell/page-layout";
import { userAgentStateQuery } from "@/upstream/queries";
import { LiveViewRoute } from "@/upstream/widgets/live-views";

const AgentsPage = lazyNamed(() => import("./page"), "AgentsListPage");
const broadcastPages = () => import("./broadcast-pages");
const BroadcastsPage = lazyNamed(broadcastPages, "BroadcastsPage");
const BroadcastPage = lazyNamed(broadcastPages, "BroadcastPage");
const AgentArtifactPage = lazyNamed(
  () => import("@/upstream/views/agents/artifact"),
  "AgentArtifactPage"
);

export const agents = {
  id: "agents",
  server: "upstream",
  routes: {
    list: pageRoute({
      ...routes.agents.list,
      element: <AgentsPage />,
      layout: groupedListLayout,
      prefetch: () => [prefetchOf(userAgentStateQuery())],
    }),
    broadcasts: pageRoute({
      ...routes.agents.broadcasts,
      element: <BroadcastsPage />,
      layout: listLayout,
    }),
    broadcast: pageRoute({
      ...routes.agents.broadcast,
      element: <BroadcastPage />,
      layout: recordLayout({ side: "panel" }),
    }),
    // Draws nothing: the shell mounts live views outside the routes. The conversation is a
    // rebuilt record and frames itself (FR4).
    live: pageRoute({ ...routes.agents.live, element: <LiveViewRoute />, layout: recordLayout() }),
    artifact: pageRoute({ ...routes.agents.artifact, element: <AgentArtifactPage /> }),
  },
  views: ["features/agents/**"],
} satisfies AppPage<typeof routes.agents>;
