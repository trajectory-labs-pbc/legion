// Upstream's live feed and live socket.

export type { EventPages } from "@upstream-dispatch/api/event-feed";
export { useEventFeed } from "@upstream-dispatch/api/event-feed";
export {
  liveSocketFor,
  useLiveSocketPill,
  useLiveSocketState,
} from "@upstream-dispatch/api/live-socket";
