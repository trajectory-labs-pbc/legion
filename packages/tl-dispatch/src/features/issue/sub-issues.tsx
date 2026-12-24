import { RecordSection } from "@legion/ui/blocks/record-section";
import { ProgressMeter } from "@legion/ui/components/progress-meter";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { type ReactNode, useState } from "react";

import { BlockedIcon, PullRequestIcon } from "@/commands/icons";
import type { SubIssue, SubIssues } from "@/data/issue/sub-issues";
import { IssueRow } from "@/parts/issue-row";
import { Fold, useOneFold } from "./fold";

const FACT = cn(
  textVariants({ size: "caption", tone: "muted" }),
  "flex items-center gap-1 tabular-nums"
);

/** What a sub-issue adds to its row: what holds it up first, then its pull request. */
function SubIssueFacts({ issue }: { issue: SubIssue }): ReactNode {
  const [blocker] = issue.waitsOn;
  const [pull] = issue.pullRequests;
  const more = issue.waitsOn.length - 1;
  return (
    <>
      {issue.below === undefined ? null : (
        <span className={cn(FACT, "max-md:hidden")}>
          {issue.below.done}/{issue.below.total}
          <span className="sr-only">sub-issues done</span>
        </span>
      )}
      {blocker === undefined ? null : (
        <span className={cn(FACT, "text-foreground")}>
          <BlockedIcon aria-hidden className="size-3.5" />
          <span className="max-md:sr-only">Waits on</span> {blocker}
          {more > 0 ? ` +${more}` : null}
        </span>
      )}
      {pull === undefined ? null : (
        // Above the row's own link, so a press opens the pull request.
        <a
          className={cn(
            FACT,
            "relative rounded-sm hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus max-md:hidden"
          )}
          href={pull.url}
          rel="noreferrer"
          target="_blank"
        >
          <PullRequestIcon aria-hidden className="size-3.5" />
          {pull.name}
        </a>
      )}
    </>
  );
}

function Rows({ rows, now }: { rows: readonly SubIssue[]; now: Date }): ReactNode {
  return (
    <ul className="-mx-3">
      {rows.map((issue) => (
        <li key={issue.key}>
          <IssueRow facts={<SubIssueFacts issue={issue} />} issue={issue} now={now} />
        </li>
      ))}
    </ul>
  );
}

/** What is left of the issue and what is done: the open sub-issues, those nearest their end first,
 *  then the done ones folded under their count. All done, the fold opens. */
export function SubIssuesSection({ subIssues }: { subIssues: SubIssues }): ReactNode {
  const { open, done, active } = subIssues;
  // The rows' ages count to when the page was drawn, as a list's do between reads.
  const [now] = useState(() => new Date());
  const fold = useOneFold(open.length === 0 ? "done" : undefined, "all done");
  const total = open.length + done.length;
  if (total === 0) return null;
  return (
    <RecordSection
      id="sub-issues"
      meta={<ProgressMeter active={active} done={done.length} total={total} />}
      title="Sub-issues"
    >
      <Rows now={now} rows={open} />
      {done.length === 0 ? null : (
        <Fold count={done.length} opening={fold("done")} title="Done">
          <Rows now={now} rows={done} />
        </Fold>
      )}
    </RecordSection>
  );
}
