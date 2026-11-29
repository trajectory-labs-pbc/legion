import { type UseQueryResult, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiErrorMessage, isSourceNotFound, removedEvenIfGone } from "@/upstream/api";
import type { ArchitectureSource, Project } from "@/upstream/contract";
import { architectureSourcesQuery, projectsQuery } from "@/upstream/queries";
import {
  refusedNote,
  stoppedNote,
  useKeyedWrite,
  useRefusalOfSubject,
  useSubmitGuard,
} from "@/upstream/writes";

export type { ArchitectureSource, Project } from "@/upstream/contract";
export { ownerRepoPattern } from "@/upstream/logic/settings";

/** A source's address: a project and one of its repositories. */
export interface SourceKey {
  readonly project: string;
  readonly repo: string;
}

export interface SourceInput extends SourceKey {
  readonly branch: string;
}

/** A write that failed: what the section says of it, and its Retry. */
export interface FailedWrite {
  note: string;
  retry: () => void;
  retrying: boolean;
}

/** `source` as the section's sentences name it: `the architecture source acme/web for CORE`. */
export const sourceName = (source: SourceKey) =>
  `the architecture source ${source.repo} for ${source.project}`;

const sameSource = (a: SourceKey, b: SourceKey) => a.project === b.project && a.repo === b.repo;

export interface ArchitectureSources {
  sources: UseQueryResult<ArchitectureSource[]>;
  projects: UseQueryResult<Project[]>;
  /** Adds a source, or changes the branch of one the project has. */
  save: { send: (input: SourceInput) => void; pending: boolean; failure?: FailedWrite };
  remove: { send: (source: SourceKey) => void; pending: boolean; failure?: FailedWrite };
  /** Imports the source's branch again; `of` is the source being refreshed. */
  refresh: { send: (source: SourceKey) => void; of?: SourceKey; failure?: FailedWrite };
}

/**
 * Every project's architecture sources, with their writes. A save runs the server's GitHub App
 * check and, once it lands, `onSaved` empties the form. A removal made again after one that landed
 * finds no source, which is the removal done. A refresh settles into the row either way, so the
 * list is read again after it. A removal's and a refresh's refusal goes once its source leaves the
 * list.
 */
export function useArchitectureSources(onSaved: () => void): ArchitectureSources {
  const queryClient = useQueryClient();
  const queryKey = architectureSourcesQuery().queryKey;
  const sources = useQuery(architectureSourcesQuery());
  const projects = useQuery(projectsQuery());
  const submitGuard = useSubmitGuard();
  const save = useKeyedWrite({
    inline: true,
    label: (input: SourceInput) => `${input.project}'s architecture source ${input.repo}`,
    method: "PUT",
    write: (input, bounds) =>
      api.putArchitectureSource(input.project, input.repo, { branch: input.branch }, bounds),
    onSettled: () => submitGuard.release(),
    onSuccess: () => {
      // The settings list's key prefixes every project's own list, so both refresh.
      void queryClient.invalidateQueries({ queryKey });
      onSaved();
    },
  });
  const remove = useKeyedWrite({
    label: (source: SourceKey) => `${source.project}'s architecture source ${source.repo} removed`,
    method: "DELETE",
    write: (source, bounds) =>
      removedEvenIfGone(
        api.deleteArchitectureSource(source.project, source.repo, bounds),
        isSourceNotFound
      ),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey }),
  });
  const refresh = useKeyedWrite({
    label: (source: SourceKey) =>
      `Refresh of ${source.project}'s architecture source ${source.repo}`,
    method: "POST",
    write: (source, bounds) => api.syncArchitectureSource(source.project, source.repo, bounds),
    onSettled: () => void queryClient.invalidateQueries({ queryKey }),
  });
  const listed = (source: SourceKey) =>
    sources.data?.some((row) => sameSource(row, source)) === true;
  const removeRefused = useRefusalOfSubject(remove, listed) ? remove.variables : undefined;
  const refreshRefused = useRefusalOfSubject(refresh, listed) ? refresh.variables : undefined;

  return {
    sources,
    projects,
    save: {
      send: (input) => submitGuard.guard(() => save.mutate(input)),
      pending: save.isPending,
      failure: save.isError
        ? {
            note:
              stoppedNote(save, "the architecture source", "saved") ??
              apiErrorMessage(save.error, "Couldn't save the architecture source."),
            retry: () => submitGuard.retryLast(save),
            retrying: save.isPending,
          }
        : undefined,
    },
    remove: {
      send: (source) => remove.mutate(source),
      pending: remove.isPending,
      failure:
        removeRefused === undefined
          ? undefined
          : {
              note:
                stoppedNote(remove, `the removal of ${sourceName(removeRefused)}`, "made") ??
                `Couldn't delete ${sourceName(removeRefused)}.`,
              retry: remove.retry,
              retrying: remove.isPending,
            },
    },
    refresh: {
      send: (source) => refresh.mutate(source),
      of: refresh.isPending ? refresh.variables : undefined,
      failure:
        refreshRefused === undefined
          ? undefined
          : {
              note:
                stoppedNote(refresh, `the refresh of ${sourceName(refreshRefused)}`, "made") ??
                refusedNote(`refresh ${sourceName(refreshRefused)}`, refresh.error),
              retry: refresh.retry,
              retrying: refresh.isPending,
            },
    },
  };
}
