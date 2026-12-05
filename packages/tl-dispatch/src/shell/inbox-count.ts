import { useInboxCount } from "@/data/inbox-count";
import { needsYouLabel } from "@/parts/needs-you";
import type { RowCount } from "./row-count";

export function useInboxRowCount(): RowCount {
  const inbox = useInboxCount();
  if (inbox.data === undefined) return { count: undefined, needsYou: true, fault: inbox.fault };
  const { waiting, unread } = inbox.data;
  if (waiting > 0 || unread === 0) {
    return { count: waiting, needsYou: true, label: needsYouLabel(waiting) };
  }
  return {
    count: unread,
    needsYou: false,
    label: unread === 1 ? "1 unread thread" : `${unread} unread threads`,
  };
}
