import { useState } from "react";

/** Whether one thing is open, and what opens and closes it. */
export interface Opening {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

/** Things of which one at most is open, each by its name. */
export function useOneOpen<Name extends string>(): (name: Name) => Opening {
  const [open, setOpen] = useState<Name | undefined>(undefined);
  return (name) => ({
    onOpenChange: (next) => setOpen((held) => (next ? name : held === name ? undefined : held)),
    open: open === name,
  });
}
