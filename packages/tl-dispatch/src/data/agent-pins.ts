import { useEffect, useRef, useSyncExternalStore } from "react";
import { upstreamKeys } from "@/browser/storage";
import {
  legacyPinnedIds,
  useAgentPinWrite,
  useAgentText,
  useLiveViews,
} from "@/upstream/data-hooks";

export {
  totalUnreadReplies,
  unreadRepliesLabel,
  useAgentPinWrite,
} from "@/upstream/data-hooks";

export type PinWrite = ReturnType<typeof useAgentPinWrite>;

/** A pinned agent's name and the way to unpin it. */
export function usePinnedAgent(sessionId: string): {
  name: string;
  unpin: () => void;
} {
  const name = useAgentText(sessionId).sessionText(sessionId, undefined);
  const writePin = useAgentPinWrite();
  return { name, unpin: () => void writePin(sessionId, false) };
}

/** Whether `login` has an agent's view open, which the agent workspace shows. */
export function useHasOpenAgents(login: string): boolean {
  const views = useLiveViews();
  return useSyncExternalStore(views.subscribe, () => views.opened(login).length > 0);
}

/**
 * Moves the pins this browser kept for `login` to Dispatch, one write at a time, once. The
 * browser forgets each pin as it moves, and one of an agent `login` cannot see. A write that fails
 * stops the move and keeps the rest for the next load.
 */
export function usePinsMigration(login: string, writePin: PinWrite): void {
  const moving = useRef<string | null>(null);
  useEffect(() => {
    const pins = upstreamKeys.legacyPinnedAgents;
    const key = pins.name(login);
    if (moving.current === key) return;
    const kept = pins.get(login);
    if (kept === undefined) return;
    moving.current = key;
    void (async () => {
      const old = legacyPinnedIds(kept);
      for (const [at, sessionId] of old.entries()) {
        if ((await writePin(sessionId, true)) === "failed") return;
        pins.set(login, JSON.stringify(old.slice(at + 1)));
      }
      pins.remove(login);
    })();
  }, [login, writePin]);
}
