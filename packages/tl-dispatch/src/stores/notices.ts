import type { ReactNode } from "react";
import { create } from "zustand";

/** One line the status corner shows for a moment, such as a copy's confirmation (KB5, TO1). */
export interface Notice {
  /** Each notice is new, so the same words said twice show twice. */
  readonly id: number;
  readonly text: string;
  /** It says what failed: an alert, not a status (TO3). */
  readonly failed: boolean;
  /** Its one action at its end, such as a link to what it reports (TO1). */
  readonly action?: ReactNode;
}

interface Notices {
  current: Notice | undefined;
  /** Shows the notice, in place of the one before it. */
  say: (text: string, failed?: boolean, action?: ReactNode) => void;
  /** Takes the notice away, unless a newer one took its place. */
  dismiss: (id: number) => void;
}

let next = 1;

/** The newest notice, which the status corner draws until it times out. */
export const useNotices = create<Notices>()((set) => ({
  current: undefined,
  say: (text, failed = false, action = undefined) => {
    next += 1;
    set({ current: { id: next, text, failed, action } });
  },
  dismiss: (id) => set((state) => (state.current?.id === id ? { current: undefined } : state)),
}));
