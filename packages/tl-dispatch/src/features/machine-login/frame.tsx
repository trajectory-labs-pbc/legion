import type { ReactNode } from "react";
import { ViewHeader } from "@/parts/view-header";

/** The machine login page's frame (FR3, FR4): its header, then its body, which scrolls on its own. */
export function MachineLoginFrame({ children }: { children: ReactNode }): ReactNode {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ViewHeader title="Machine login" />
      {children}
    </div>
  );
}
