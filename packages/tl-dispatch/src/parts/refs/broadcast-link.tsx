import type { ReactNode } from "react";

import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";

import type { AnchorProps } from "./links";

/** A broadcast's page. Its own module, apart from the links the shell draws, so only the
 *  broadcast pages carry it. */
export function BroadcastLink({
  id,
  ...props
}: AnchorProps & { id: string; state?: unknown }): ReactNode {
  return <PageLink {...props} page={routes.agents.broadcast} params={{ id }} />;
}
