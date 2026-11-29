import { RecordHeader } from "@legion/ui/blocks/record-header";
import type { ReactNode } from "react";
import { SettingsBreadcrumb } from "@/parts/refs";

/** The machine login page's frame (FR3, FR4): its bar, whose way back is Settings (IV4), then its
 *  body, which scrolls on its own. */
export function MachineLoginFrame({ children }: { children: ReactNode }): ReactNode {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <RecordHeader breadcrumb={<SettingsBreadcrumb name="Machine logins" />} />
      {children}
    </div>
  );
}
