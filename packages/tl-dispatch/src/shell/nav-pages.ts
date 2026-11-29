import type { NavName } from "@/commands/nav";
import type { PageRoute } from "@/navigation/page-route";
import { agents } from "@/pages/agents";
import { delivery } from "@/pages/delivery";
import { inbox } from "@/pages/inbox";
import { machineLogin } from "@/pages/machine-login";
import { machines } from "@/pages/machines";
import { priorities } from "@/pages/priorities";
import { settings } from "@/pages/settings";

/** The route each sidebar destination opens; its label, icon and key are the nav table's. */
export const NAV_PAGES = {
  inbox: inbox.routes.home,
  agents: agents.routes.list,
  priorities: priorities.routes.list,
  delivery: delivery.routes.delivery,
  pipeline: delivery.routes.pipeline,
  machines: machines.routes.list,
  settings: settings.routes.settings,
} as const satisfies Readonly<Record<NavName, PageRoute<string, string>>>;

/** The pages with no row of their own, by the destination whose row they mark as current. */
export const NAV_MEMBERS: Readonly<Partial<Record<NavName, readonly PageRoute<string, string>[]>>> =
  {
    // A machine's login is approved and revoked on this page.
    machines: [machineLogin.routes.machine],
  };
