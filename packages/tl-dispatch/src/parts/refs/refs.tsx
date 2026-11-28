import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import {
  BotIcon,
  CircleHelpIcon,
  FileTextIcon,
  FolderIcon,
  GitPullRequestIcon,
  TargetIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { useAgentName } from "@/data/agents";
import { referenceTriggerProps } from "@/navigation/references";
import { StatusGlyph } from "@/parts/status";

import {
  AgentLink,
  AskLink,
  DocumentLink,
  IssueLink,
  PersonLink,
  PriorityLink,
  ProjectLink,
  PullRequestLink,
} from "./links";
import { RefKey, type RefProps, RefShape, RefWords } from "./ref-shape";

const GLYPH = "size-3.5 shrink-0 text-muted-foreground";

/** A 16 px round face: a person's initial, or the agent glyph. */
function Face({ children }: { children: ReactNode }): ReactNode {
  return (
    <span
      aria-hidden
      className={cn(
        textVariants({ size: "caption" }),
        "grid size-4 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"
      )}
    >
      {children}
    </span>
  );
}

/** An issue: its key, then its title when the caller has it; a chip may lead with its status. */
export function IssueRef({
  issueKey,
  title,
  status,
  ...shape
}: RefProps & { issueKey: string; title?: string; status?: string }): ReactNode {
  return (
    <RefShape
      {...shape}
      kind="issue"
      leading={status === undefined ? undefined : <StatusGlyph status={status} />}
      link={(anchor) => (
        <IssueLink
          {...anchor}
          {...referenceTriggerProps({ kind: "issue", key: issueKey })}
          issueKey={issueKey}
        />
      )}
    >
      <RefKey>{issueKey}</RefKey>
      {title === undefined ? null : <RefWords>{title}</RefWords>}
    </RefShape>
  );
}

/** An ask on an issue: the issue's key, then the question or "Ask". */
export function AskRef({
  issueKey,
  askId,
  question,
  ...shape
}: RefProps & { issueKey: string; askId: string; question?: string }): ReactNode {
  return (
    <RefShape
      {...shape}
      kind="ask"
      leading={<CircleHelpIcon aria-hidden className={GLYPH} />}
      link={(anchor) => (
        <AskLink
          {...anchor}
          {...referenceTriggerProps({ kind: "ask", key: issueKey, id: askId })}
          askId={askId}
          issueKey={issueKey}
        />
      )}
    >
      <RefKey>{issueKey}</RefKey>
      <RefWords>{question ?? "Ask"}</RefWords>
    </RefShape>
  );
}

/** An agent's name as the registry knows it. */
function RegistryName({ sessionId }: { sessionId: string }): ReactNode {
  return <RefWords>{useAgentName(sessionId)}</RefWords>;
}

/** An agent: its face and its name; it opens the agent's live view. */
export function AgentRef({
  sessionId,
  name,
  ...shape
}: RefProps & { sessionId: string; name?: string }): ReactNode {
  return (
    <RefShape
      {...shape}
      kind="agent"
      leading={
        <Face>
          <BotIcon className="size-3" />
        </Face>
      }
      link={(anchor) => <AgentLink {...anchor} sessionId={sessionId} />}
    >
      {name === undefined ? <RegistryName sessionId={sessionId} /> : <RefWords>{name}</RefWords>}
    </RefShape>
  );
}

/** A person: their initial and their login; it opens their page. */
export function PersonRef({ login, ...shape }: RefProps & { login: string }): ReactNode {
  return (
    <RefShape
      {...shape}
      kind="person"
      leading={<Face>{login.charAt(0).toUpperCase()}</Face>}
      link={(anchor) => <PersonLink {...anchor} login={login} />}
    >
      <RefWords>{login}</RefWords>
    </RefShape>
  );
}

/** Who did a thing: an agent's session, else a person by login. */
export function ActorRef({
  actor,
  ...shape
}: RefProps & { actor: { kind: string; id: string } }): ReactNode {
  return actor.kind === "session" ? (
    <AgentRef {...shape} sessionId={actor.id} />
  ) : (
    <PersonRef {...shape} login={actor.id} />
  );
}

/** A project: its glyph and its key, or its name when the caller has it. */
export function ProjectRef({
  project,
  name,
  ...shape
}: RefProps & { project: string; name?: string }): ReactNode {
  return (
    <RefShape
      {...shape}
      kind="project"
      leading={<FolderIcon aria-hidden className={GLYPH} />}
      link={(anchor) => <ProjectLink {...anchor} project={project} />}
    >
      <RefWords>{name ?? project}</RefWords>
    </RefShape>
  );
}

/** A priority: its glyph and its title. */
export function PriorityRef({
  id,
  title,
  ...shape
}: RefProps & { id: string; title: string }): ReactNode {
  return (
    <RefShape
      {...shape}
      kind="priority"
      leading={<TargetIcon aria-hidden className={GLYPH} />}
      link={(anchor) => <PriorityLink {...anchor} id={id} />}
    >
      <RefWords>{title}</RefWords>
    </RefShape>
  );
}

/** A project document: its glyph and its name, else its slug. */
export function DocumentRef({
  project,
  slug,
  name,
  ...shape
}: RefProps & { project: string; slug: string; name?: string }): ReactNode {
  return (
    <RefShape
      {...shape}
      kind="document"
      leading={<FileTextIcon aria-hidden className={GLYPH} />}
      link={(anchor) => (
        <DocumentLink
          {...anchor}
          {...referenceTriggerProps({ kind: "document", project, slug })}
          project={project}
          slug={slug}
        />
      )}
    >
      <RefWords>{name ?? slug}</RefWords>
    </RefShape>
  );
}

/** A pull request outside Dispatch: its glyph, `#number` and title, in a new tab
 *  (`PullRequestLink`). */
export function PullRequestRef({
  url,
  number,
  title,
  ...shape
}: RefProps & { url: string; number?: number; title?: string }): ReactNode {
  return (
    <RefShape
      {...shape}
      kind="pull-request"
      leading={<GitPullRequestIcon aria-hidden className={GLYPH} />}
      link={(anchor) => <PullRequestLink {...anchor} url={url} />}
    >
      {number === undefined ? null : <RefKey>#{number}</RefKey>}
      {title === undefined && number !== undefined ? null : <RefWords>{title ?? url}</RefWords>}
    </RefShape>
  );
}
