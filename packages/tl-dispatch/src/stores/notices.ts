import { create } from "zustand";

/** One line the status corner shows for a moment, such as a copy's confirmation (KB5, TO1). */
export interface Notice {
  /** Each notice is new, so the same words said twice show twice. */
  readonly id: number;
  readonly text: string;
  /** It says what failed: an alert, not a status (TO3). */
  readonly failed: boolean;
}

interface Notices {
  current: Notice | undefined;
  /** Shows the notice, in place of the one before it. */
  say: (text: string, failed?: boolean) => void;
  /** Takes the notice away, unless a newer one took its place. */
  dismiss: (id: number) => void;
}

let next = 1;

/** The newest notice, which the status corner draws until it times out. */
export const useNotices = create<Notices>()((set) => ({
  current: undefined,
  say: (text, failed = false) => {
    next += 1;
    set({ current: { id: next, text, failed } });
  },
  dismiss: (id) => set((state) => (state.current?.id === id ? { current: undefined } : state)),
}));
