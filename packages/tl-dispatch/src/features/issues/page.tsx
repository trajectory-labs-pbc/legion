import type { ReactNode } from "react";

import { NotFound } from "@/features/not-found";
import { Flagged } from "@/parts/flags";
import { IssuesView } from "./view";

/** The Issues page while this browser's New Issues flag is on; else no such page. */
export function IssuesPage(): ReactNode {
  return (
    <Flagged
      fallback={
        <div className="p-6">
          <NotFound />
        </div>
      }
      flag="new-issues"
    >
      <IssuesView />
    </Flagged>
  );
}
