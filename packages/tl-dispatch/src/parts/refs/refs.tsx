import { Avatar, AvatarFallback } from "@legion/ui/components/avatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@legion/ui/components/tooltip";
import { BotIcon, FileTextIcon, FolderIcon, GitPullRequestIcon } from "lucide-react";
import type { ReactElement, ReactNode } from "react";

import { useAgentName } from "@/data/agents";
import { referenceTriggerProps } from "@/navigation/references";
import { StatusGlyph } from "@/parts/status";

import {
  AgentLink,
  DocumentLink,
  IssueLink,
  PersonLink,
  ProjectLink,
  PullRequestLink,
} from "./links";
import { RefKey, type RefProps, RefShape, RefWords } from "./ref-shape";

const GLYPH = "size-3.5 shrink-0 text-muted-foreground";

/** A 16 px face, the one avatar at the size of text: a person's initial, or the agent glyph. */
function Face({ children }: { children: ReactNode }): ReactNode {
  return (
    <Avatar aria-hidden size="xs">
      <AvatarFallback>{children}</AvatarFallback>
    </Avatar>
  );
}

/** An author's face beside their name, as a ref leads with it: the agent glyph, or a person's
 *  initial. */
export function ActorFace({ kind, name }: { kind: "agent" | "person"; name: string }): ReactNode {
  return (
    <Face>{kind === "agent" ? <BotIcon className="size-3" /> : name.charAt(0).toUpperCase()}</Face>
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

/** An agent's name as the registry knows it. */
function RegistryName({ sessionId }: { sessionId: string }): ReactNode {
  return <RefWords>{useAgentName(sessionId)}</RefWords>;
}

/** What an avatar ref's link element is given: its name, its kind, and its shape. */
interface AvatarAnchor {
  "aria-label": string;
  className: string;
  "data-ref": string;
}

/** The one form of an author at a row's end (RF1): their 24 px face alone, named in its tooltip,
 *  a link above the row's click area (RF3). */
function AvatarRef({
  kind,
  link,
  face,
  name,
}: {
  kind: string;
  link: (anchor: AvatarAnchor) => ReactElement;
  face: ReactNode;
  name: string;
}): ReactNode {
  return (
    <Tooltip>
      <TooltipTrigger
        render={link({
          "aria-label": name,
          className:
            "relative flex size-6 rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
          "data-ref": kind,
        })}
      >
        <Avatar size="sm">
          <AvatarFallback>{face}</AvatarFallback>
        </Avatar>
      </TooltipTrigger>
      <TooltipContent>{name}</TooltipContent>
    </Tooltip>
  );
}

/** An agent as an avatar ref: the agent glyph, named by the registry's title. */
function AgentAvatar({ sessionId, name }: { sessionId: string; name?: string }): ReactNode {
  const known = useAgentName(sessionId);
  return (
    <AvatarRef
      face={<BotIcon className="size-3.5" />}
      kind="agent"
      link={(anchor) => <AgentLink {...anchor} sessionId={sessionId} />}
      name={name ?? known}
    />
  );
}

/** An agent: its face and its name; it opens the agent's live view. `avatar` is its face alone,
 *  as a person's is at a row's end. */
export function AgentRef({
  sessionId,
  name,
  variant,
  ...shape
}: Omit<RefProps, "variant"> & {
  sessionId: string;
  name?: string;
  variant?: RefProps["variant"] | "avatar";
}): ReactNode {
  if (variant === "avatar") return <AgentAvatar name={name} sessionId={sessionId} />;
  return (
    <RefShape
      {...shape}
      kind="agent"
      variant={variant}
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

/**
 * A person: their face and their login; it opens their page. `avatar` is the one form of a person
 * at a row's end (RF1): their 24 px face alone, named in its tooltip, a link above the row's click
 * area (RF3).
 */
export function PersonRef({
  login,
  variant,
  ...shape
}: Omit<RefProps, "variant"> & {
  login: string;
  variant?: RefProps["variant"] | "avatar";
}): ReactNode {
  const initial = login.charAt(0).toUpperCase();
  if (variant === "avatar") {
    return (
      <AvatarRef
        face={initial}
        kind="person"
        link={(anchor) => <PersonLink {...anchor} login={login} />}
        name={login}
      />
    );
  }
  return (
    <RefShape
      {...shape}
      kind="person"
      leading={<Face>{initial}</Face>}
      variant={variant}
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
}: Omit<RefProps, "variant"> & {
  actor: { kind: string; id: string };
  variant?: RefProps["variant"] | "avatar";
}): ReactNode {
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
 *  (`PullRequestLink`). A list whose every row is a pull request draws it with no glyph
 *  (`glyph={false}`): the mark would say nothing the list does not. */
export function PullRequestRef({
  url,
  number,
  title,
  glyph = true,
  ...shape
}: RefProps & { url: string; number?: number; title?: string; glyph?: boolean }): ReactNode {
  return (
    <RefShape
      {...shape}
      kind="pull-request"
      leading={glyph ? <GitPullRequestIcon aria-hidden className={GLYPH} /> : undefined}
      link={(anchor) => <PullRequestLink {...anchor} url={url} />}
    >
      {number === undefined ? null : <RefKey>#{number}</RefKey>}
      {title === undefined && number !== undefined ? null : <RefWords>{title ?? url}</RefWords>}
    </RefShape>
  );
}
