import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, apiErrorMessage, replaceQueryData } from "@/upstream/api";
import type { LegionSetting } from "@/upstream/contract";
import { type LegionDaemons, useLegionDaemons } from "@/upstream/logic/settings";
import { legionDaemonQuery } from "@/upstream/queries";
import { SendStoppedError, stoppedWriteNote, useKeyedWrite } from "@/upstream/writes";
import { isPerson, useSession } from "./session";

export type { LegionSetting } from "@/upstream/contract";

/** A daemon a person named: the project it serves and the base URL its state is read from. */
interface DaemonInput {
  readonly project: string;
  readonly state_url: string;
}

/** A write the server refused or never answered, or a URL the field itself refused. An `input`
 *  refusal is the field's, so it offers no Retry: the URL has to change first. */
type FailedAction = { readonly kind: "save" | "remove" | "input"; readonly message: string };

/** What a project's entry held before a write changed it: its daemon, `null` for none, or
 *  `undefined` where the entry was never read. */
type PreviousDaemon = { previous: LegionSetting | null | undefined };

/**
 * The daemon base URL a setting may hold, trimmed, or the refusal that names what is wrong with
 * it: the server's rule in the server's own words, so the field refuses what the route would. A
 * URL the server parses differently is still its call, and its 400 shows where this one would.
 */
export function legionStateUrl(raw: string): { readonly url: string; readonly refusal: string } {
  const trimmed = raw.trim().replace(/\/$/, "");
  if (trimmed === "") {
    return { refusal: "state_url is required", url: "" };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      refusal: "state_url must be an absolute http(s) URL with a host and no path",
      url: "",
    };
  }
  if (
    (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
    parsed.host === "" ||
    // A URL with no path parses here with `/` for one, since the trailing slash is trimmed above.
    (parsed.pathname !== "" && parsed.pathname !== "/")
  ) {
    return {
      refusal: "state_url must be an absolute http(s) URL with a host and no path",
      url: "",
    };
  }
  if (
    parsed.username !== "" ||
    parsed.password !== "" ||
    trimmed.includes("?") ||
    parsed.hash !== ""
  ) {
    return { refusal: "state_url must carry no user, password, query or fragment", url: "" };
  }
  return { refusal: "", url: trimmed };
}

export interface LegionDaemonSettings {
  /** A person may name and remove daemons; any other reader sees them only. */
  human: boolean;
  legion: LegionDaemons;
  /** Saves `rawUrl` as `project`'s daemon, unless the field refuses it first. */
  save: (project: string, rawUrl: string) => void;
  remove: (project: string) => void;
  /** Either write is out. */
  writing: boolean;
  /** The newest refusal, with its write's Retry; none for the field's own. */
  failure?: { note: string; retry?: () => void; retrying: boolean };
}

/**
 * Every project's Legion daemon, read one project at a time, with the writes that name or remove
 * one. Each write shows its row at the press and puts it back if refused; neither holds back the
 * project's reads, since another browser names a daemon as this one does and no live event says so.
 * Once a write settles the project is read again. `onSaved` empties the form once a save lands.
 */
export function useLegionDaemonSettings(onSaved: () => void): LegionDaemonSettings {
  const queryClient = useQueryClient();
  const human = isPerson(useSession());
  const legion = useLegionDaemons();
  const [failed, setFailed] = useState<FailedAction>();
  const daemonKey = (named: string) => legionDaemonQuery(named).queryKey;
  const saveDaemon = useKeyedWrite<LegionSetting, DaemonInput, PreviousDaemon>({
    method: "PUT",
    write: ({ project, state_url }, bounds) => api.putLegionDaemon(project, state_url, bounds),
    inline: true,
    label: ({ project }) => `${project}'s Legion daemon`,
    onError: (error, variables, context) => {
      queryClient.setQueryData(daemonKey(variables.project), context?.previous);
      setFailed({
        kind: "save",
        message:
          error instanceof SendStoppedError
            ? stoppedWriteNote(`the Legion daemon of ${variables.project}`, "saved", {
                method: "PUT",
                stopped: error,
              })
            : apiErrorMessage(error, `Couldn't save ${variables.project}'s Legion daemon.`),
      });
    },
    onMutate: (variables) => {
      const key = daemonKey(variables.project);
      void queryClient.cancelQueries({ exact: true, queryKey: key });
      const previous = queryClient.getQueryData(key);
      const optimistic: LegionSetting = {
        // As the server keeps it: whoever first named this project's daemon, else this person.
        created_by: previous?.created_by ?? { id: "you", kind: "user" },
        project: variables.project,
        state_url: variables.state_url,
        updated_at: new Date().toISOString(),
      };
      queryClient.setQueryData(key, optimistic);
      return { previous };
    },
    // An answer goes over any read of the project still out, asked before it.
    onSuccess: (setting) => {
      if (setting !== null) replaceQueryData(queryClient, daemonKey(setting.project), setting);
      setFailed(undefined);
      onSaved();
    },
    onSettled: (_setting, _error, variables) =>
      queryClient.invalidateQueries({ queryKey: daemonKey(variables.project) }),
  });
  const removeDaemon = useKeyedWrite<void, string, PreviousDaemon>({
    method: "DELETE",
    write: (project: string, bounds) => api.deleteLegionDaemon(project, bounds),
    inline: true,
    label: (project) => `${project}'s Legion daemon removed`,
    onError: (error, project, context) => {
      queryClient.setQueryData(daemonKey(project), context?.previous);
      setFailed({
        kind: "remove",
        message:
          error instanceof SendStoppedError
            ? stoppedWriteNote(`the removal of ${project}'s Legion daemon`, "made", {
                method: "DELETE",
                stopped: error,
              })
            : apiErrorMessage(error, `Couldn't remove ${project}'s Legion daemon.`),
      });
    },
    onMutate: (project) => {
      const key = daemonKey(project);
      void queryClient.cancelQueries({ exact: true, queryKey: key });
      const previous = queryClient.getQueryData(key);
      queryClient.setQueryData(key, null);
      return { previous };
    },
    onSuccess: () => setFailed(undefined),
    onSettled: (_answer, _error, project) =>
      queryClient.invalidateQueries({ queryKey: daemonKey(project) }),
  });
  const writing = saveDaemon.isPending || removeDaemon.isPending;
  // The refusal shown is the newest press of its write, so Retry is that write's own, which sends
  // the same `PUT` or `DELETE` again.
  const retry =
    failed?.kind === "save"
      ? saveDaemon.retry
      : failed?.kind === "remove"
        ? removeDaemon.retry
        : undefined;

  return {
    human,
    legion,
    save: (project, rawUrl) => {
      const { refusal, url } = legionStateUrl(rawUrl);
      if (refusal !== "") {
        setFailed({ kind: "input", message: refusal });
        return;
      }
      saveDaemon.mutate({ project, state_url: url });
    },
    remove: (project) => removeDaemon.mutate(project),
    writing,
    failure: failed === undefined ? undefined : { note: failed.message, retry, retrying: writing },
  };
}
