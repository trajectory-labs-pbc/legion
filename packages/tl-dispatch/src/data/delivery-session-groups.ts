import { useQueryClient } from "@tanstack/react-query";

import { api, isLiveQuery, type WriteBounds, type WriteMethod } from "@/upstream/api";
import type { DeliverySessionGroup } from "@/upstream/contract";
import { useAgentText } from "@/upstream/data-hooks";
import { storedSessionTitle } from "@/upstream/logic/delivery";
import {
  refusedNote,
  SendStoppedError,
  stoppedWriteNote,
  useKeyedWrite,
  useRefusalOfSubject,
} from "@/upstream/writes";

export type { DeliverySessionGroup } from "@/upstream/contract";

/** One change to the groups, as upstream's editor makes it: what it is in the editor's sentences
 *  (`the rename of the group Crew`), the group it changes, its method and one attempt of it. A
 *  create changes no group yet and names what it makes (`made`). */
export interface SessionGroupChange {
  readonly group?: DeliverySessionGroup;
  readonly made?: string;
  readonly method: WriteMethod;
  readonly run: (bounds: WriteBounds) => Promise<unknown>;
  readonly what: string;
}

/** A session of the window, as the editor lists it. */
export interface WindowSession {
  readonly session: string;
  /** Its stored title, or undefined when the window's read holds none. */
  readonly storedTitle: string | undefined;
  /** Its name in words, for a sentence or a button's name. */
  readonly text: string;
  /** How many of the window's pull requests its commits name. */
  readonly prs: number;
  /** The group it is in, by name. */
  readonly group: string | undefined;
}

/** The changes the editor makes, each one request of upstream's routes. */
export const sessionGroupChanges = {
  create: (name: string, sessions: readonly string[]): SessionGroupChange => ({
    made: `The group “${name}”`,
    method: "POST",
    run: (bounds) => api.createDeliverySessionGroup({ name, sessions: [...sessions] }, bounds),
    what: `the new group ${name}`,
  }),
  rename: (group: DeliverySessionGroup, name: string): SessionGroupChange => ({
    group,
    method: "PATCH",
    run: (bounds) => api.updateDeliverySessionGroup(group.id, { name }, bounds),
    what: `the rename of the group ${group.name}`,
  }),
  add: (group: DeliverySessionGroup, sessions: readonly string[]): SessionGroupChange => ({
    group,
    method: "PATCH",
    run: (bounds) => api.updateDeliverySessionGroup(group.id, { add: [...sessions] }, bounds),
    what: `the sessions added to ${group.name}`,
  }),
  remove: (group: DeliverySessionGroup, session: WindowSession): SessionGroupChange => ({
    group,
    method: "PATCH",
    run: (bounds) =>
      api.updateDeliverySessionGroup(group.id, { remove: [session.session] }, bounds),
    what: `the removal of ${session.text} from ${group.name}`,
  }),
  delete: (group: DeliverySessionGroup): SessionGroupChange => ({
    group,
    method: "DELETE",
    run: (bounds) => api.deleteDeliverySessionGroup(group.id, bounds),
    what: `the deletion of the group ${group.name}`,
  }),
};

export interface SessionGroupsEditing {
  /** The window's sessions, those with the most pull requests first, then by name. */
  sessions: readonly WindowSession[];
  /** A session by id, a member no pull request of the window names included. */
  sessionOf: (session: string) => WindowSession;
  /** Makes one change, unless one is out. */
  send: (change: SessionGroupChange, onSuccess?: () => void) => void;
  pending: boolean;
  /** What the editor says of the newest change Dispatch refused, or did not confirm. It goes once
   *  the group it was about is renamed or removed. */
  failure: string | undefined;
  /** What a create made when Dispatch lost its answer. */
  madeUnanswered: string | undefined;
  forgetUnanswered: () => void;
}

/**
 * The session groups' writes, as upstream's editor makes them: one change at a time under its own
 * key. A save reaches the page's live views as Dispatch's own delta, so it refreshes only the
 * `["delivery"]` reads that are not live.
 */
export function useSessionGroupsEditing({
  groups,
  titles,
  counts,
}: {
  groups: readonly DeliverySessionGroup[];
  titles: Readonly<Record<string, string>>;
  counts: Readonly<Record<string, number>>;
}): SessionGroupsEditing {
  const queryClient = useQueryClient();
  const text = useAgentText();
  const save = useKeyedWrite({
    inline: true,
    label: (change: SessionGroupChange) => `Session groups: ${change.what}`,
    method: (change) => change.method,
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: ["delivery"],
        predicate: (query) => !isLiveQuery(query),
      }),
    write: (change, bounds) => change.run(bounds),
  });
  const refused = useRefusalOfSubject(
    save,
    ({ group: changed }) =>
      changed === undefined ||
      groups.some((group) => group.id === changed.id && group.name === changed.name)
  )
    ? save.variables
    : undefined;
  const groupOf = new Map<string, string>();
  for (const group of groups) {
    for (const session of group.sessions ?? []) groupOf.set(session, group.name);
  }
  const sessionOf = (session: string): WindowSession => {
    const storedTitle = storedSessionTitle(titles, session);
    return {
      session,
      storedTitle,
      text: text.sessionText(session, storedTitle),
      prs: counts[session] ?? 0,
      group: groupOf.get(session),
    };
  };
  const sessions = Object.keys(counts)
    .map(sessionOf)
    .sort((a, b) => b.prs - a.prs || a.text.localeCompare(b.text));
  return {
    sessions,
    sessionOf,
    send: (change, onSuccess) => save.mutate(change, { onSuccess: () => onSuccess?.() }),
    pending: save.isPending,
    failure:
      refused === undefined
        ? undefined
        : save.error instanceof SendStoppedError
          ? stoppedWriteNote(refused.what, "saved", {
              anew: "Making it again sends it as a new write.",
            })
          : refusedNote(`save ${refused.what}`, save.error),
    madeUnanswered: save.unanswered?.variables.made,
    forgetUnanswered: save.forgetUnanswered,
  };
}
