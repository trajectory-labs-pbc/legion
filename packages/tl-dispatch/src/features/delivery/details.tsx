import { Badge } from "@legion/ui/components/badge";
import { Button } from "@legion/ui/components/button";
import { Fact, FactList } from "@legion/ui/components/fact";
import { Heading } from "@legion/ui/components/heading";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@legion/ui/components/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@legion/ui/components/table";
import { Text } from "@legion/ui/components/text";
import { ExternalLinkIcon } from "lucide-react";
import type { ReactNode } from "react";

import {
  type DeliveryPR,
  type DeliveryRun,
  type DeliveryTimelineWithMeasures,
  runOutcome,
} from "@/data/delivery";
import { type DeliveryRunJobDetail, prFacts, useDeliveryRun } from "@/data/delivery-list";
import { IssueRef, PullRequestLink } from "@/parts/refs";
import { AgentName } from "@/upstream/widgets/agent-name";
import { ExternalLink, minutesText } from "./measures";

/** What the detail shows: a merged pull request by its id, or a deploy run by its number. */
export type DeliveryDetail =
  | { readonly kind: "pr"; readonly id: string }
  | { readonly kind: "run"; readonly id: number };

const WHEN = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const when = (iso: string | null) => (iso === null ? "Not yet" : WHEN.format(new Date(iso)));

/** A merged pull request: its title, the link to it, and what upstream's drill-down said of it. */
function PRDetail({ pr, data }: { pr: DeliveryPR; data: DeliveryTimelineWithMeasures }): ReactNode {
  const facts = prFacts(pr, data);
  return (
    <>
      <SheetHeader>
        <SheetTitle>Details</SheetTitle>
        <SheetDescription className="flex items-center gap-2">
          Pull request {pr.id}
          {pr.rework ? <Badge variant="outline">Rework</Badge> : null}
        </SheetDescription>
      </SheetHeader>
      <div className="flex flex-col gap-6 px-4 pb-4">
        <Text render={<p />} weight="medium">
          {pr.title}
        </Text>
        <Button
          className="self-start"
          render={<PullRequestLink url={pr.url} />}
          size="sm"
          variant="outline"
        >
          <ExternalLinkIcon aria-hidden data-icon="inline-start" />
          Open pull request
        </Button>
        <FactList className="sm:grid-cols-1">
          <Fact label="Author">{pr.author}</Fact>
          <Fact label="Dispatch issue">
            {pr.issue === null ? (
              "No issue"
            ) : (
              <IssueRef issueKey={pr.issue} title={pr.issue_title ?? undefined} />
            )}
          </Fact>
          <Fact label="Priority">{facts.priority}</Fact>
          <Fact label="Components">{facts.components}</Fact>
          <Fact label="Parent agent">{facts.parentAgent}</Fact>
          <Fact label="Sessions">
            {facts.sessions.length === 0 ? (
              "None"
            ) : (
              <span className="flex min-w-0 flex-col items-start">
                {facts.sessions.map(({ session, storedTitle }) => (
                  <AgentName
                    className="max-w-full"
                    key={session}
                    sessionId={session}
                    storedTitle={storedTitle}
                  />
                ))}
              </span>
            )}
          </Fact>
          <Fact label="Merged">{when(pr.merged_at)}</Fact>
          <Fact label="Deployed">{when(pr.deployed_at)}</Fact>
          <Fact label="Lead time, merge → production">
            {facts.leadTimeMinutes === undefined
              ? "Not yet deployed"
              : minutesText(facts.leadTimeMinutes)}
          </Fact>
        </FactList>
        {pr.partial ? (
          <Text render={<p />} tone="muted">
            Still completing: some fields wait for the next reconcile pass.
          </Text>
        ) : null}
        {pr.unfetchable_reason === null ? null : (
          <Text render={<p />} tone="muted">
            GitHub can no longer give it: {pr.unfetchable_reason}
          </Text>
        )}
      </div>
    </>
  );
}

const seconds = (job: DeliveryRunJobDetail): string => {
  if (job.started_at === null || job.completed_at === null) return "";
  return `${Math.round((Date.parse(job.completed_at) - Date.parse(job.started_at)) / 1000)} s`;
};

/** Every job of the run with its result, read once the detail opens; a deploy's with how long
 *  each took. */
function RunJobs({ run, durations }: { run: DeliveryRun; durations: boolean }): ReactNode {
  const read = useDeliveryRun(run.id);
  if (read.state === "loading") {
    return (
      <Text render={<p />} tone="muted">
        Reading the run's jobs…
      </Text>
    );
  }
  if (read.state === "error") {
    return (
      <Text render={<p />} tone="danger">
        The run's jobs could not be read.
      </Text>
    );
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Job</TableHead>
          <TableHead>Result</TableHead>
          {durations ? <TableHead numeric>Took</TableHead> : null}
        </TableRow>
      </TableHeader>
      <TableBody>
        {(read.data.jobs ?? []).map((job) => (
          <TableRow key={job.name}>
            <TableCell>{job.name}</TableCell>
            <TableCell>
              <Text tone={job.conclusion === "failure" ? "danger" : "default"}>
                {job.conclusion ?? "running"}
              </Text>
            </TableCell>
            {durations ? <TableCell numeric>{seconds(job)}</TableCell> : null}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** A deploy run: the pull requests it shipped and its jobs, or, when it failed, the jobs that
 *  failed first and then all of them. */
function RunDetail({ run }: { run: DeliveryRun }): ReactNode {
  const failed = runOutcome(run) === "failed";
  const shipped = run.prs ?? [];
  return (
    <>
      <SheetHeader>
        <SheetTitle>Details</SheetTitle>
        <SheetDescription>
          {failed ? "Pipeline failure" : "Deploy"}: run #{run.id}, started {when(run.started_at)}
        </SheetDescription>
      </SheetHeader>
      <div className="flex flex-col gap-6 px-4 pb-4">
        <Button
          className="self-start"
          render={<ExternalLink href={run.url} />}
          size="sm"
          variant="outline"
        >
          <ExternalLinkIcon aria-hidden data-icon="inline-start" />
          Open run
        </Button>
        {failed ? (
          <section className="flex flex-col gap-2">
            <Heading size="group">Failed jobs</Heading>
            {(run.failed_jobs ?? []).map((job) => (
              <Text key={job.name} render={<p />} tone="danger">
                {job.name} at {when(job.completed_at)}
              </Text>
            ))}
            {(run.failed_jobs ?? []).length === 0 && run.production?.conclusion === "failure" ? (
              <Text render={<p />} tone="danger">
                The production job at {when(run.production.completed_at)}
              </Text>
            ) : null}
          </section>
        ) : (
          <section className="flex flex-col gap-2">
            <Heading size="group">Pull requests shipped ({shipped.length})</Heading>
            {shipped.map((pr) => (
              <Text key={pr.id} render={<p />}>
                {pr.id} — {pr.title}
              </Text>
            ))}
          </section>
        )}
        <section className="flex flex-col gap-2">
          <Heading size="group">{failed ? "All jobs" : "Jobs"}</Heading>
          <RunJobs durations={!failed} run={run} />
        </section>
      </div>
    </>
  );
}

/**
 * Upstream's drill-down, at the right edge and titled Details as upstream's is: a merged pull
 * request, or a deploy run, by the item the page names, with the links to it. One the window no
 * longer holds says so. Escape and its close button close it, and focus goes back to the row that
 * opened it.
 */
export function DeliveryDetailSheet({
  detail,
  data,
  onClose,
}: {
  detail: DeliveryDetail | null;
  data: DeliveryTimelineWithMeasures;
  onClose: () => void;
}): ReactNode {
  const pr =
    detail?.kind === "pr" ? (data.prs ?? []).find((one) => one.id === detail.id) : undefined;
  const run =
    detail?.kind === "run" ? (data.runs ?? []).find((one) => one.id === detail.id) : undefined;
  return (
    <Sheet
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      open={detail !== null}
    >
      <SheetContent className="w-full overflow-y-auto sm:max-w-md" closeLabel="Close details">
        {pr !== undefined ? (
          <PRDetail data={data} pr={pr} />
        ) : run !== undefined ? (
          <RunDetail run={run} />
        ) : (
          <SheetHeader>
            <SheetTitle>Details</SheetTitle>
            <SheetDescription>
              {detail?.kind === "run" ? `Run #${detail.id}` : `Pull request ${detail?.id ?? ""}`} is
              not in this window.
            </SheetDescription>
          </SheetHeader>
        )}
      </SheetContent>
    </Sheet>
  );
}
