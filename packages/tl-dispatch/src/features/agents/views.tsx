import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import type { ViewTab } from "@/parts/view-header";

/** Agents' two views, as the tabs of the header both draw under the one title "Agents" (FR3):
 *  the live sessions (`/agents`) and the broadcasts sent to them (`/agents/broadcasts`). */
export function agentsViews(current: "sessions" | "broadcasts"): readonly ViewTab[] {
  return [
    {
      label: "Sessions",
      link: <PageLink page={routes.agents.list} />,
      current: current === "sessions",
    },
    {
      label: "Broadcasts",
      link: <PageLink page={routes.agents.broadcasts} />,
      current: current === "broadcasts",
    },
  ];
}
