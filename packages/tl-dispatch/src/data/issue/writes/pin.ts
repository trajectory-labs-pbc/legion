import type { IssueHeaderWrites } from "@/upstream/logic/issue";

/** Whether the reader keeps the issue in their sidebar. */
export interface PinWrite {
  readonly pinned: boolean;
  readonly toggle: () => void;
}

export const pinWrite = (
  { pin, pinGuard }: Pick<IssueHeaderWrites, "pin" | "pinGuard">,
  issueKey: string,
  pinned: boolean
): PinWrite => ({
  pinned,
  toggle: () => pinGuard.guard(() => pin.mutate({ issueKey, pinned: !pinned })),
});
