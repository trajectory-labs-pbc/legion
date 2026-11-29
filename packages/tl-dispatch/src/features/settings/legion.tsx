import { SettingsSection } from "@legion/ui/blocks/settings-section";
import { Button } from "@legion/ui/components/button";
import { Input } from "@legion/ui/components/input";
import { Label } from "@legion/ui/components/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@legion/ui/components/table";
import { textVariants } from "@legion/ui/lib/typography";
import { type FormEvent, type ReactNode, useState } from "react";
import { type LegionDaemonSettings, useLegionDaemonSettings } from "@/data/legion-daemons";
import { ReadFailure } from "@/data/read-failure";
import { TableSkeleton } from "@/loading/table-skeleton";
import { FailedWriteAlert } from "@/parts/failed-write";
import { Timestamp } from "@/upstream/widgets/timestamp";
import { ProjectSelect } from "./project-select";

const HEADINGS = ["Project", "Daemon state URL", "Changed"] as const;
const MONO = textVariants({ className: "font-mono", size: "caption" });

function DaemonRows({ settings }: { settings: LegionDaemonSettings }) {
  const { human, legion, remove, writing } = settings;
  const daemons = legion.daemons ?? [];
  if (daemons.length === 0) {
    return (
      <TableRow>
        <TableCell
          className={textVariants({ tone: "muted" })}
          colSpan={HEADINGS.length + (human ? 1 : 0)}
        >
          No project names a Legion daemon yet.
        </TableCell>
      </TableRow>
    );
  }
  return daemons.map((setting) => (
    <TableRow key={setting.project}>
      <TableCell className={MONO}>{setting.project}</TableCell>
      <TableCell className={MONO} data-legion-daemon-url>
        {setting.state_url}
      </TableCell>
      <TableCell className={textVariants({ tone: "muted" })}>
        <Timestamp at={setting.updated_at} />
      </TableCell>
      {human ? (
        <TableCell className="text-right">
          <Button
            aria-label={`Remove the Legion daemon of ${setting.project}`}
            disabled={writing}
            onClick={() => remove(setting.project)}
            size="sm"
            variant="quiet-danger"
          >
            Remove
          </Button>
        </TableCell>
      ) : null}
    </TableRow>
  ));
}

/**
 * Which project's state Dispatch reads from which Legion daemon, one row a project that names one.
 * A person is offered the form that names a daemon and each row's Remove; any other reader sees
 * the rows only, and the server refuses a credential that names one project.
 */
export function LegionDaemonsSection(): ReactNode {
  const [project, setProject] = useState("");
  const [stateUrl, setStateUrl] = useState("");
  const settings = useLegionDaemonSettings(() => {
    setProject("");
    setStateUrl("");
  });
  const { human, legion, save, writing, failure } = settings;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save(project, stateUrl);
  };

  let body: ReactNode;
  if (legion.daemons === undefined || legion.projects === undefined) {
    body = legion.isError ? (
      <ReadFailure
        fault={{ retry: legion.retry, retrying: legion.isFetching }}
        noun="the Legion daemons"
      />
    ) : (
      <TableSkeleton headings={HEADINGS} label="Loading Legion daemons" />
    );
  } else {
    body = (
      <>
        <Table>
          <TableHeader>
            <TableRow>
              {HEADINGS.map((heading) => (
                <TableHead key={heading} scope="col">
                  {heading}
                </TableHead>
              ))}
              {human ? (
                <TableHead scope="col">
                  <span className="sr-only">Actions</span>
                </TableHead>
              ) : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            <DaemonRows settings={settings} />
          </TableBody>
        </Table>
        {human ? (
          <form className="flex flex-wrap items-end gap-3" onSubmit={submit}>
            <div className="flex min-w-40 flex-1 flex-col gap-1">
              <Label htmlFor="legion-project">Legion project</Label>
              <ProjectSelect
                disabled={writing}
                id="legion-project"
                onChange={setProject}
                projects={legion.projects}
                value={project}
              />
            </div>
            <div className="flex min-w-40 flex-1 flex-col gap-1">
              <Label htmlFor="legion-state-url">Legion daemon state URL</Label>
              <Input
                className="font-mono"
                disabled={writing}
                id="legion-state-url"
                onChange={(event) => setStateUrl(event.target.value)}
                placeholder="https://daemon.example"
                required
                value={stateUrl}
              />
            </div>
            <Button disabled={writing} type="submit" variant="outline">
              Save Legion daemon
            </Button>
          </form>
        ) : null}
        {failure === undefined ? null : <FailedWriteAlert failure={failure} />}
      </>
    );
  }

  return (
    <SettingsSection
      description={
        <>
          Naming a project&apos;s Legion daemon here makes Dispatch read that daemon&apos;s state
          once a minute and record what changed. No page shows that record yet. The address is the
          daemon&apos;s base URL, with no path: Dispatch reads <code>/legion/v1/state</code> under
          it. Removing one stops the reading; what was read stays.
          {human ? "" : " Sign in to name one."}
        </>
      }
      id="legion-daemons"
      title="Legion"
    >
      {body}
    </SettingsSection>
  );
}
