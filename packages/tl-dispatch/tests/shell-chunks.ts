import { act } from "react";

/**
 * Waits, inside `act`, for code that loads lazily, so it never arrives after the test, outside
 * `act`, in that test or the next file's.
 */
export function chunksArrive(...loads: (() => Promise<unknown>)[]): Promise<void> {
  return act(async () => {
    for (const load of loads) await load();
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  });
}

/** The Inbox view's chunk, which a move to `/` loads. */
export const inboxViewArrives = () => chunksArrive(() => import("@/features/inbox/view"));

/** A live conversation's chunk, which the first live view loads. */
export const liveViewArrives = () => chunksArrive(() => import("@/features/agents"));

/** The issue page's chunk, and the outline page's that it loads for a reader who chose it. */
export const outlineIssuePageArrives = () =>
  chunksArrive(
    () => import("@/upstream/views/issue"),
    () => import("@/upstream/views/issue-outline")
  );

/** The chunks the shell itself draws lazily: upstream's margin and the account's menu. */
export const shellChunksArrive = () =>
  chunksArrive(
    () => import("@/upstream/widgets/margin"),
    () => import("@/shell/account-menu")
  );
