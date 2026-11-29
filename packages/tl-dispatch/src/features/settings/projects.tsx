import { SettingsSection } from "@legion/ui/blocks/settings-section";
import { Button } from "@legion/ui/components/button";
import { Input } from "@legion/ui/components/input";
import { Label } from "@legion/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@legion/ui/components/select";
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
  assigneeOptions,
  NOT_OWNER_NAME,
  ownerRepo,
  PROJECT_NAME_MAX,
  type ProjectsSettings,
  useDefaultAssigneeWrite,
  useDefaultRepositoryWrite,
  useProjectsSettings,
} from "@/data/projects-settings";
import { ReadFailure, readFailureOf } from "@/data/read-failure";
import { TableSkeleton } from "@/loading/table-skeleton";
import { FailedWriteAlert } from "@/parts/failed-write";
import { Timestamp } from "@/upstream/widgets/timestamp";

const HEADINGS = ["Key", "Name", "Default assignee", "Default repository", "Created"] as const;
const MUTED = textVariants({ tone: "muted" });
const MONO = textVariants({ className: "font-mono", size: "caption" });

/**
 * A default-assignee picker: everyone who has signed in, and nothing else, since no write clears a
 * default. `onReach` fires the moment a reader points at, touches, focuses or opens it, which is
 * when the people list is read. While `unread` says the project's default is not known, it is the
 * picker's one item and the picker takes no pick.
 */
function AssigneeSelect({
  assignee,
  disabled,
  id,
  label,
  logins,
  onPick,
  onReach,
  unread,
}: {
  assignee: string | undefined;
  disabled?: boolean;
  id?: string;
  label?: string;
  logins: readonly string[];
  onPick: (assignee: string) => void;
  onReach: () => void;
  unread?: string | null;
}): ReactNode {
  const shown = unread ?? null;
  const options = shown === null ? assigneeOptions(assignee, logins) : [shown];
  const items = options.map((login) => ({ label: login, value: login }));
  return (
    <Select
      disabled={disabled === true || shown !== null}
      items={items}
      onOpenChange={(open) => {
        if (open) onReach();
      }}
      onValueChange={(picked) => {
        if (picked !== null && picked !== assignee) onPick(picked);
      }}
      required
      value={shown ?? assignee ?? null}
    >
      <SelectTrigger
        aria-label={label}
        className="w-full min-w-32"
        id={id}
        onFocus={onReach}
        onPointerEnter={onReach}
        onTouchStart={onReach}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** One project's default-assignee cell: the picker and, under it, the refusal of the project's
 *  newest save. `stored` is `undefined` while the defaults read has not answered for this project:
 *  every project names a person, so the cell reads as not read yet rather than as nobody. */
function DefaultAssigneeCell({
  logins,
  onReach,
  project,
  readFailed,
  stored,
}: {
  logins: readonly string[];
  onReach: () => void;
  project: string;
  readFailed: boolean;
  stored: string | undefined;
}): ReactNode {
  const write = useDefaultAssigneeWrite(project);
  const unread = stored === undefined ? (readFailed ? "Unavailable" : "Loading…") : null;
  return (
    <div className="flex flex-col gap-2">
      <AssigneeSelect
        assignee={write.shown?.value ?? stored}
        label={`Default assignee of ${project}`}
        logins={logins}
        onPick={write.submit}
        onReach={onReach}
        unread={unread}
      />
      {write.refusal === null ? null : (
        <FailedWriteAlert
          failure={{ note: write.refusal, retry: write.retry, retrying: write.pending }}
        />
      )}
    </div>
  );
}

/** One project's default-repository cell: the box holds the project's default, and an empty box
 *  reads None. Save sends what was typed, an `owner/name` or `null` for an emptied box; a value
 *  that is not `owner/name` is refused at the box and nothing is sent. Clear sends `null`. */
function DefaultRepositoryCell({
  project,
  stored,
}: {
  project: string;
  stored: string | null;
}): ReactNode {
  const write = useDefaultRepositoryWrite(project);
  const repo = write.shown === undefined ? stored : write.shown.value;
  /** What the reader typed since the box last showed the project's default; null while it shows
   *  it. */
  const [draft, setDraft] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);
  const submit = (value: string | null) => {
    setDraft(null);
    setRefused(false);
    if (value !== repo) {
      write.submit(value);
    }
  };
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (draft === null) {
      return;
    }
    const typed = draft.trim();
    if (typed !== "" && !ownerRepo.test(typed)) {
      setRefused(true);
      return;
    }
    submit(typed === "" ? null : typed);
  };
  return (
    <div className="flex flex-col gap-2">
      <form className="flex flex-wrap items-center gap-1" onSubmit={save}>
        <Input
          aria-invalid={refused || undefined}
          aria-label={`Default repository of ${project}`}
          autoComplete="off"
          className="w-48 min-w-0 font-mono"
          onChange={(event) => {
            setDraft(event.target.value);
            setRefused(false);
          }}
          placeholder="None"
          spellCheck={false}
          value={draft ?? repo ?? ""}
        />
        <Button
          aria-label={`Save the default repository of ${project}`}
          size="sm"
          type="submit"
          variant="ghost"
        >
          Save
        </Button>
        {repo === null ? null : (
          <Button
            aria-label={`Clear the default repository of ${project}`}
            onClick={() => submit(null)}
            size="sm"
            variant="quiet-danger"
          >
            Clear
          </Button>
        )}
      </form>
      {refused ? (
        <p className={textVariants({ className: "text-danger", size: "caption" })} role="alert">
          {NOT_OWNER_NAME}
        </p>
      ) : null}
      {write.refusal === null ? null : (
        <FailedWriteAlert
          failure={{ note: write.refusal, retry: write.retry, retrying: write.pending }}
        />
      )}
    </div>
  );
}

function ProjectRows({ settings }: { settings: ProjectsSettings }) {
  const rows = settings.projects.data ?? [];
  if (rows.length === 0) {
    return (
      <TableRow>
        <TableCell className={MUTED} colSpan={HEADINGS.length}>
          No projects yet.
        </TableCell>
      </TableRow>
    );
  }
  return rows.map((project) => (
    <TableRow key={project.key}>
      <TableCell className={MONO}>{project.key}</TableCell>
      <TableCell>{project.name}</TableCell>
      <TableCell className="align-top">
        <DefaultAssigneeCell
          logins={settings.logins}
          onReach={settings.wantUsers}
          project={project.key}
          readFailed={settings.defaults.isError}
          stored={settings.defaultAssignees.get(project.key)}
        />
      </TableCell>
      <TableCell className="align-top">
        <DefaultRepositoryCell project={project.key} stored={project.default_repo ?? null} />
      </TableCell>
      <TableCell className={MUTED}>
        <Timestamp at={project.created_at} />
      </TableCell>
    </TableRow>
  ));
}

/**
 * The native projects, each with its two settings: the default assignee, the person an issue made
 * with nobody named lands on, which every project names and no write clears; and the optional
 * default repository an issue of the project resolves to when it and its parents name none. Then
 * the form that creates a project.
 */
export function ProjectsSection(): ReactNode {
  const [key, setKey] = useState("");
  const [name, setName] = useState("");
  // `null` is "nobody has picked", which reads as the viewer: the server's own default.
  const [assignee, setAssignee] = useState<string | null>(null);
  const settings = useProjectsSettings(() => {
    setKey("");
    setName("");
    setAssignee(null);
  });
  const { create, projects } = settings;
  const newAssignee = assignee ?? settings.viewer ?? "";
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // An emptied form, a create that landed, sends nothing, and so does one whose default
    // assignee is nobody, which is a page whose viewer has not resolved.
    if (key === "" || name.trim() === "" || newAssignee === "") return;
    create.send({ default_assignee: newAssignee, key, name });
  };
  const fault = readFailureOf(projects);
  const defaultsFault = readFailureOf(settings.defaults);

  return (
    <SettingsSection
      description="Native issues are grouped under a project key, such as CORE-1."
      id="projects"
      title="Projects"
    >
      {projects.data === undefined ? (
        fault === undefined ? (
          <TableSkeleton headings={HEADINGS} label="Loading projects" />
        ) : (
          <ReadFailure fault={fault} noun="projects" />
        )
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                {HEADINGS.map((heading) => (
                  <TableHead key={heading} scope="col">
                    {heading}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              <ProjectRows settings={settings} />
            </TableBody>
          </Table>
          <p className={textVariants({ className: "max-w-prose", tone: "muted" })}>
            Every project names a default assignee, and it cannot be cleared: an issue created with
            nobody named, and with no person, token owner or assigned parent to take it, goes to
            that person, and so does a question on an issue nobody holds. A project&apos;s default
            repository is optional. An issue of the project takes it when the issue and its parent
            issues name no repository.
          </p>
          {defaultsFault === undefined ? null : (
            <ReadFailure fault={defaultsFault} noun="the default assignees" />
          )}
          <form className="flex flex-wrap items-end gap-3" onSubmit={submit}>
            <div className="flex w-32 flex-col gap-1">
              <Label htmlFor="project-key">Key</Label>
              <Input
                className="font-mono"
                disabled={create.pending}
                id="project-key"
                onChange={(event) => {
                  create.forgetUnanswered();
                  setKey(event.target.value.trim().toUpperCase());
                }}
                placeholder="CORE"
                required
                value={key}
              />
            </div>
            <div className="flex min-w-40 flex-1 flex-col gap-1">
              <Label htmlFor="project-name">Name</Label>
              <Input
                disabled={create.pending}
                id="project-name"
                maxLength={PROJECT_NAME_MAX}
                onChange={(event) => setName(event.target.value)}
                placeholder="Core"
                required
                value={name}
              />
            </div>
            <div className="flex min-w-40 flex-col gap-1">
              <Label htmlFor="project-default-assignee">Default assignee</Label>
              <AssigneeSelect
                assignee={newAssignee === "" ? undefined : newAssignee}
                disabled={create.pending || newAssignee === ""}
                id="project-default-assignee"
                logins={settings.logins}
                onPick={setAssignee}
                onReach={settings.wantUsers}
              />
            </div>
            <Button loading={create.pending} type="submit" variant="outline">
              New project
            </Button>
          </form>
          {create.unanswered === undefined ? null : (
            <p className={MUTED} role="status">
              Project {create.unanswered} was made, but Dispatch lost its answer, so it may take a
              moment to appear.
            </p>
          )}
          {create.failure === undefined ? null : <FailedWriteAlert failure={create.failure} />}
        </>
      )}
    </SettingsSection>
  );
}
