import type { ReactNode } from "react";

import { lazyNamed } from "@/loading/lazy-named";
import { Flagged } from "@/parts/flags";

// A reader loads the code of the one page they see.
const IssueView = lazyNamed(() => import("./view"), "IssueView");
const UpstreamIssuePage = lazyNamed(() => import("@/upstream/views/issue"), "IssuePage");

/** An issue: the new page while this browser's New issue page flag is on, else upstream's. */
export function IssuePage(): ReactNode {
  return (
    <Flagged fallback={<UpstreamIssuePage />} flag="new-issue-page">
      <IssueView />
    </Flagged>
  );
}
