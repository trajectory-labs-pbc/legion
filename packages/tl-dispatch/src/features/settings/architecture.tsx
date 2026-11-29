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
import {
  type ArchitectureSource,
  type ArchitectureSources,
  ownerRepoPattern,
  useArchitectureSources,
} from "@/data/architecture-sources";
import { ReadFailure, readFailureOf } from "@/data/read-failure";
import { TableSkeleton } from "@/loading/table-skeleton";
import { FailedWriteAlert } from "@/parts/failed-write";
import { Timestamp } from "@/upstream/widgets/timestamp";
import { ProjectSelect } from "./project-select";

const HEADINGS = ["Project", "Repository", "Branch", "Status"] as const;
const MONO = textVariants({ className: "font-mono", size: "caption" });
const MUTED = textVariants({ tone: "muted" });

/** `1 component`, `N components`: how much of the project's model one source supplies. */
const componentCount = (count: number) => (count === 1 ? "1 component" : `${count} components`);

/** What a source's last import says: its error, the commit it imported, or that its access is
 *  verified and nothing is imported yet. */
function SourceStatus({ source }: { source: ArchitectureSource }): ReactNode {
  const commit =
    source.last_commit === null ? null : (
      <span className={MONO}>{source.last_commit.slice(0, 12)}</span>
    );
  if (source.last_error !== null) {
    return (
      <>
        <span className="text-danger">{source.last_error}</span>
        {commit === null ? null : (
          <span className={textVariants({ className: "block", tone: "muted" })}>
            Previous model stays up at {commit} · {componentCount(source.components)}
          </span>
        )}
      </>
    );
  }
  if (commit === null) return "Access verified";
  return (
    <>
      Synced {commit} · {componentCount(source.components)}
      {source.last_sync_at === null ? null : (
        <>
          {" "}
          <Timestamp at={source.last_sync_at} />
        </>
      )}
    </>
  );
}

function SourceRows({ list }: { list: ArchitectureSources & { rows: ArchitectureSource[] } }) {
  const { rows, refresh, remove, save } = list;
  if (rows.length === 0) {
    return (
      <TableRow>
        <TableCell className={MUTED} colSpan={HEADINGS.length + 1}>
          No architecture sources yet.
        </TableCell>
      </TableRow>
    );
  }
  return rows.map((source) => {
    const refreshing =
      refresh.of !== undefined &&
      refresh.of.project === source.project &&
      refresh.of.repo === source.repo;
    const key = { project: source.project, repo: source.repo };
    return (
      <TableRow key={`${source.project} ${source.repo}`}>
        <TableCell className={MONO}>{source.project}</TableCell>
        <TableCell className={MONO}>{source.repo}</TableCell>
        <TableCell
          className={textVariants({ className: "font-mono", size: "caption", tone: "muted" })}
        >
          {source.branch}
        </TableCell>
        <TableCell className={textVariants({ className: "whitespace-normal", tone: "muted" })}>
          <SourceStatus source={source} />
        </TableCell>
        <TableCell className="text-right whitespace-nowrap">
          <Button
            aria-label={`Refresh architecture source ${source.repo} for ${source.project}`}
            disabled={refresh.of !== undefined || remove.pending || save.pending}
            onClick={() => refresh.send(key)}
            size="sm"
            variant="ghost"
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </Button>
          <Button
            aria-label={`Delete architecture source ${source.repo} for ${source.project}`}
            disabled={remove.pending || save.pending}
            onClick={() => remove.send(key)}
            size="sm"
            variant="quiet-danger"
          >
            Delete
          </Button>
        </TableCell>
      </TableRow>
    );
  });
}

/**
 * The projects' architecture sources, one row a repository: its branch and what its last import
 * says, with Refresh and Delete; then the form that adds a source, or changes the branch of one a
 * project has. Saving runs the server's GitHub App check, and a refusal shows under the form.
 */
export function ArchitectureSourcesSection(): ReactNode {
  const [project, setProject] = useState("");
  const [repository, setRepository] = useState("");
  const [branch, setBranch] = useState("main");
  const list = useArchitectureSources(() => {
    setProject("");
    setRepository("");
    setBranch("main");
  });
  const { sources, projects, save, remove, refresh } = list;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.send({ branch, project, repo: repository });
  };
  const fault = readFailureOf(sources, projects);

  let body: ReactNode;
  if (sources.data === undefined || projects.data === undefined) {
    body =
      fault === undefined ? (
        <TableSkeleton headings={[...HEADINGS, ""]} label="Loading architecture sources" />
      ) : (
        <ReadFailure fault={fault} noun="architecture sources" />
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
              <TableHead scope="col">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <SourceRows list={{ ...list, rows: sources.data }} />
          </TableBody>
        </Table>
        <form className="flex flex-wrap items-end gap-3" onSubmit={submit}>
          <div className="flex min-w-40 flex-1 flex-col gap-1">
            <Label htmlFor="architecture-source-project">Source project</Label>
            <ProjectSelect
              disabled={save.pending}
              id="architecture-source-project"
              onChange={setProject}
              projects={projects.data}
              value={project}
            />
          </div>
          <div className="flex min-w-40 flex-1 flex-col gap-1">
            <Label htmlFor="architecture-source-repository">Source repository</Label>
            <Input
              className="font-mono"
              disabled={save.pending}
              id="architecture-source-repository"
              onChange={(event) => setRepository(event.target.value)}
              pattern={ownerRepoPattern}
              placeholder="owner/repo"
              required
              value={repository}
            />
          </div>
          <div className="flex min-w-32 flex-col gap-1">
            <Label htmlFor="architecture-source-branch">Branch</Label>
            <Input
              className="font-mono"
              disabled={save.pending}
              id="architecture-source-branch"
              onChange={(event) => setBranch(event.target.value)}
              required
              value={branch}
            />
          </div>
          <Button disabled={remove.pending} loading={save.pending} type="submit" variant="outline">
            Add source
          </Button>
        </form>
      </>
    );
  }

  return (
    <SettingsSection
      description="A project can import its architecture documents from several repositories, each on one branch. Its component model is every source's components together, so a component id must not repeat across a project's sources. Saving verifies the Dispatch GitHub App can read the repository and that the branch exists in it (a branch name, not a commit or tag); saving a repository the project already has changes its branch."
      id="architecture-sources"
      title="Architecture sources"
    >
      {body}
      {save.failure === undefined ? null : <FailedWriteAlert failure={save.failure} />}
      {remove.failure === undefined ? null : <FailedWriteAlert failure={remove.failure} />}
      {refresh.failure === undefined ? null : <FailedWriteAlert failure={refresh.failure} />}
    </SettingsSection>
  );
}
