import { Timeline } from "@upstream-dispatch/features/delivery/Timeline";

import { upstreamView } from "@/upstream/mark";

export type { TimelineSelection } from "@upstream-dispatch/features/delivery/Timeline";

// Upstream's ECharts timeline: the merges take the colours of the caller's scale; its axes, deploys,
// failures and waiting line keep upstream's canvas colours.
export const DeliveryTimeline = upstreamView(Timeline);
