import {
  type Mutation,
  type QueryKey,
  type UseQueryResult,
  useMutationState,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useState } from "react";
import { api, apiErrorMessage, replaceQueryData, type WriteBounds } from "@/upstream/api";
import type {
  CreateProjectInput,
  Project,
  ProjectDefaultAssignee,
  ProjectDefaultRepository,
} from "@/upstream/contract";
import { NOT_OWNER_NAME, ownerRepoPattern, wholeValue } from "@/upstream/logic/settings";
import { projectDefaultAssigneesQuery, projectsQuery, usersQuery } from "@/upstream/queries";
import {
  type KeyedPress,
  SendStoppedError,
  stoppedNote,
  stoppedWriteNote,
  useKeyedWrite,
  useSubmitGuard,
} from "@/upstream/writes";
import { useSession } from "./session";

export type { Project } from "@/upstream/contract";
export { PROJECT_NAME_MAX } from "@/upstream/contract";
export { NOT_OWNER_NAME };

/** The check a default-repository cell makes before it sends. The server holds the name to
 *  GitHub's own grammar, which is stricter, and its refusal shows under the cell. */
export const ownerRepo = wholeValue(ownerRepoPattern);

/** The options a default-assignee picker offers: everyone who has signed in, with the selected
 *  login ahead of them when the list does not hold it, so a control never shows a value its
 *  options lack. `undefined` is nobody selected, and the list stands as it is. */
export function assigneeOptions(
  selected: string | undefined,
  logins: readonly string[]
): readonly string[] {
  return selected === undefined || logins.includes(selected) ? logins : [selected, ...logins];
}

export interface ProjectsSettings {
  projects: UseQueryResult<Project[]>;
  defaults: UseQueryResult<ProjectDefaultAssignee[]>;
  /** Each project's default assignee, as the defaults read holds it. */
  defaultAssignees: ReadonlyMap<string, string>;
  /** Everyone who has signed in, once a picker asked for them (`wantUsers`). */
  logins: readonly string[];
  /** A picker was reached: the people list is read from now on. */
  wantUsers: () => void;
  /** The signed-in person, whom a new project defaults to. */
  viewer: string | undefined;
  create: {
    send: (input: CreateProjectInput) => void;
    pending: boolean;
    /** The key of a project Dispatch made and lost the answer to. */
    unanswered?: string;
    forgetUnanswered: () => void;
    failure?: { note: string; retry: () => void; retrying: boolean };
  };
}

/**
 * The native projects, their default assignees, the people who can be one, and the write that
 * creates a project. The people list is read only once a reader reaches for a picker, so opening
 * Settings makes no request for it. `onCreated` empties the form once a create lands, with or
 * without an answer.
 */
export function useProjectsSettings(onCreated: () => void): ProjectsSettings {
  const queryClient = useQueryClient();
  const submitGuard = useSubmitGuard();
  const projects = useQuery(projectsQuery());
  const defaults = useQuery(projectDefaultAssigneesQuery());
  const [usersWanted, setUsersWanted] = useState(false);
  const users = useQuery({ ...usersQuery(), enabled: usersWanted });
  const session = useSession();
  const viewer = session.state === "ready" ? session.data.login : undefined;
  const createProject = useKeyedWrite({
    inline: true,
    label: (input: CreateProjectInput) => `New project ${input.key}`,
    method: "POST",
    write: (input, bounds) => api.createProject(input, bounds),
    onSettled: () => submitGuard.release(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: projectsQuery().queryKey });
      // The project list carries no default assignee: the defaults read is the one place the new
      // project's comes from, and the read the page holds was answered before it existed.
      void queryClient.invalidateQueries({ queryKey: projectDefaultAssigneesQuery().queryKey });
      onCreated();
    },
  });
  return {
    projects,
    defaults,
    defaultAssignees: new Map((defaults.data ?? []).map((row) => [row.project, row.assignee])),
    logins: (users.data ?? []).map((user) => user.login),
    wantUsers: () => setUsersWanted(true),
    viewer,
    create: {
      send: (input) => submitGuard.guard(() => createProject.mutate(input)),
      pending: createProject.isPending,
      unanswered: createProject.unanswered?.variables.key,
      forgetUnanswered: createProject.forgetUnanswered,
      failure: createProject.isError
        ? {
            note:
              stoppedNote(createProject, "the new project", "made") ??
              apiErrorMessage(createProject.error, "Couldn't create the project."),
            retry: () => submitGuard.retryLast(createProject),
            retrying: createProject.isPending,
          }
        : undefined,
    },
  };
}

/** One pick of a project setting: a person for the default assignee, and an `owner/name` or
 *  `null` (none) for the default repository. Each pick is its own object, so a save can tell
 *  whether it is still the newest pick by identity. */
type SettingPick<TValue> = { value: TValue };

/** What a pick's save resolves to when a newer pick was waiting behind it: nothing was sent. */
type SettingSuperseded = { superseded: true };

/** One save as the mutation cache holds it: the press the keyed write made of a pick. */
type SettingSave<TAnswer, TValue> = Mutation<
  TAnswer | SettingSuperseded | null,
  Error,
  KeyedPress<SettingPick<TValue>>
>;

/** The pick a save in the mutation cache carries, which the cache types as unknown. */
function pickOf(save: { state: { variables: unknown } } | undefined): unknown {
  const press = save?.state.variables;
  return typeof press === "object" && press !== null && "variables" in press
    ? press.variables
    : undefined;
}

/** What a row reads from one project's saves of one setting. */
export interface ProjectSettingWrite<TValue> {
  /** Whether any save of this project is still out or waiting. */
  pending: boolean;
  /** What the row says of the project's newest save when it did not land, until another save
   *  starts; `null` otherwise. */
  refusal: string | null;
  /** Makes the project's newest save again. A no-op unless that save did not land. */
  retry: () => void;
  /** The newest pick still saving or queued; `undefined` shows the stored value. */
  shown: SettingPick<TValue> | undefined;
  submit: (value: TValue) => void;
}

/**
 * One project's saves of one setting. The mutation scope runs a project's saves of the setting one
 * at a time in pick order in the client's mutation cache, so a save still out or waiting when the
 * row unmounts keeps its place, and a pick on a remounted row waits behind it. When a save's turn
 * comes and a newer pick waits behind it, it sends nothing: the server ends at the last pick. The
 * row shows the newest pick still pending, else the stored value, and reads the newest save's
 * refusal from the cache, so a row mounted after a failure still says so. Each answer lands in
 * `queryKey`, the read that holds the setting, which is read again after each save that reached
 * the server settles.
 */
function useProjectSettingWrite<TAnswer extends object, TValue, TRows>({
  label,
  project,
  queryKey,
  save,
  setting,
  store,
  what,
}: {
  label: (value: TValue) => string;
  project: string;
  queryKey: QueryKey;
  save: (value: TValue, bounds: WriteBounds) => Promise<TAnswer>;
  /** The setting's name in the mutation key and scope, such as `default-assignee`. */
  setting: string;
  /** The rows of the `queryKey` read with a save's answer in them. */
  store: (rows: TRows | undefined, saved: TAnswer) => TRows | undefined;
  /** The setting in the row's refusal, such as `the default assignee`. */
  what: string;
}): ProjectSettingWrite<TValue> {
  // Every project setting is saved with a `PUT`; the refusal is read from the cache, where no
  // write is in hand to read the method from.
  const method = "PUT";
  const queryClient = useQueryClient();
  const mutationKey = [`project-${setting}`, project];
  const mutation = useKeyedWrite<TAnswer | SettingSuperseded, SettingPick<TValue>>({
    mutationKey,
    scope: { id: `project-${setting}:${project}` },
    // A refused save stays in the cache until a newer save of the project settles and removes it
    // (see onSettled), so a row mounted later can still say so.
    gcTime: Number.POSITIVE_INFINITY,
    inline: true,
    label: (pick) => label(pick.value),
    method,
    write: async (pick, bounds): Promise<TAnswer | SettingSuperseded> => {
      // The cache lists mutations in the order they were made, so the last pending one is the
      // newest pick, and only it need reach the server.
      const waiting = queryClient
        .getMutationCache()
        .findAll({ exact: true, mutationKey, status: "pending" });
      if (pickOf(waiting.at(-1)) !== pick) {
        return { superseded: true };
      }
      return save(pick.value, bounds);
    },
    // A read already out was asked before this save and could land over its answer, so the answer
    // goes over the reads out then as well (`replaceQueryData`).
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: (saved) => {
      if (saved === null || "superseded" in saved) {
        return;
      }
      replaceQueryData<TRows>(queryClient, queryKey, (rows) => store(rows, saved));
    },
    onSettled: (saved) => {
      // With gcTime Infinity nothing else clears this project's saves: keep at most the newest
      // settled save and the pending ones.
      const cache = queryClient.getMutationCache();
      for (const older of cache.findAll({ exact: true, mutationKey })) {
        if (older.state.status !== "pending") {
          cache.remove(older);
        }
      }
      // A superseded save changed nothing on the server.
      if (saved == null || !("superseded" in saved)) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
  const saves = useMutationState<
    {
      error: Error | null;
      pick: SettingPick<TValue> | undefined;
      status: SettingSave<TAnswer, TValue>["state"]["status"];
    },
    SettingSave<TAnswer, TValue>
  >({
    filters: { exact: true, mutationKey },
    select: (each) => ({
      error: each.state.error,
      pick: each.state.variables?.variables,
      status: each.state.status,
    }),
  });
  const pendingPicks = saves.filter((each) => each.status === "pending");
  const newest = saves.at(-1);
  const error = newest?.status === "error" ? newest.error : null;
  return {
    pending: pendingPicks.length > 0,
    refusal:
      error === null
        ? null
        : error instanceof SendStoppedError
          ? stoppedWriteNote(what, "saved", { method, stopped: error })
          : apiErrorMessage(error, `Couldn't update ${what}.`),
    retry: () => {
      // Read from the cache, not `saves`, whose structural sharing can hand back an older save's
      // pick where the two are deep-equal.
      const newestSave = queryClient
        .getMutationCache()
        .findAll({ exact: true, mutationKey })
        .at(-1);
      const failed = newestSave?.state.status === "error" ? pickOf(newestSave) : undefined;
      if (failed === undefined || newest?.pick === undefined) {
        return;
      }
      // A press this row made and the reader stopped is made again as that press; any other is
      // retried as a new pick of the same value, which `saves` holds deep-equal.
      const press = mutation.stopped((pick) => pick === failed);
      if (press === undefined || !mutation.again(press)) {
        mutation.mutate({ value: newest.pick.value });
      }
    },
    shown: pendingPicks.at(-1)?.pick,
    submit: (value) => mutation.mutate({ value }),
  };
}

/** One project's default-assignee saves. A pick always names a person: no write clears a
 *  default. Each answer lands in the defaults read. */
export function useDefaultAssigneeWrite(project: string): ProjectSettingWrite<string> {
  return useProjectSettingWrite<ProjectDefaultAssignee, string, ProjectDefaultAssignee[]>({
    label: (assignee) => `${project}'s default assignee ${assignee}`,
    project,
    queryKey: projectDefaultAssigneesQuery().queryKey,
    save: (assignee, bounds) => api.putProjectDefaultAssignee(project, { assignee }, bounds),
    setting: "default-assignee",
    store: (rows, saved) => {
      if (rows === undefined) {
        return rows;
      }
      const others = rows.filter((row) => row.project !== saved.project);
      return [...others, saved];
    },
    what: "the default assignee",
  });
}

/** One project's default-repository saves. A pick is an `owner/name`, or `null` to clear the
 *  default. Each answer lands in the project list, which holds the default as `default_repo`. */
export function useDefaultRepositoryWrite(project: string): ProjectSettingWrite<string | null> {
  return useProjectSettingWrite<ProjectDefaultRepository, string | null, Project[]>({
    label: (repo) =>
      repo === null
        ? `${project}'s default repository cleared`
        : `${project}'s default repository ${repo}`,
    project,
    queryKey: projectsQuery().queryKey,
    save: (repo, bounds) => api.putProjectDefaultRepository(project, { repo }, bounds),
    setting: "default-repository",
    store: (rows, saved) =>
      rows?.map((row) => (row.key === saved.project ? withDefaultRepo(row, saved.repo) : row)),
    what: "the default repository",
  });
}

/** `project` with `repo` as its default repository. A project with none carries no
 *  `default_repo`, as the project list answers it. */
function withDefaultRepo(project: Project, repo: string | null): Project {
  const { default_repo: _previous, ...rest } = project;
  return repo === null ? rest : { ...rest, default_repo: repo };
}
