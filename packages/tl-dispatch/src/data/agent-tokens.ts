import { type UseQueryResult, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, replaceQueryData } from "@/upstream/api";
import {
  type AgentToken,
  type CreatedAgentToken,
  DISPATCH_SCOPES,
  DISPATCH_TOKEN_SCOPES,
  type DispatchScope,
  type DispatchTokenScope,
} from "@/upstream/contract";
import { compareTimestamps } from "@/upstream/logic/agents";
import { stoppedNote, useKeyedWrite } from "@/upstream/writes";

export type {
  AgentToken,
  CreatedAgentToken,
  DispatchScope,
  DispatchTokenScope,
} from "@/upstream/contract";
export { DISPATCH_SCOPES, DISPATCH_TOKEN_SCOPES };

const agentTokensQueryKey = ["agent-tokens"] as const;

/** Both scopes: what a new token holds unless the reader clears one. */
export const BOTH_SCOPES: readonly DispatchTokenScope[] = DISPATCH_SCOPES;

/** A mint Dispatch made and lost the answer to: the label it was pressed with, the tokens listed
 *  under any label at the press (`before`), and whether the list has been read again since. */
export interface LostMint {
  readonly label: string;
  readonly before: readonly string[];
  readonly listed: boolean;
}

/** The live tokens labelled `label` that were not listed at the press, newest first: the tokens
 *  the lost mint can be. Read by id rather than by time, since the browser's clock and the
 *  database's need not agree. */
function lostTokens(
  tokens: readonly AgentToken[] | undefined,
  { before, label }: LostMint
): AgentToken[] {
  return (tokens ?? [])
    .filter(
      (token) => token.name === label && token.revoked_at === null && !before.includes(token.id)
    )
    .sort((a, b) => compareTimestamps(b.created_at, a.created_at));
}

/** The words a token holds, `read` among them, out of the closed list this build knows: a word it
 *  does not know is left out, and a token whose list came back absent holds none. */
export function heldScopes(scopes: readonly string[] | null): DispatchTokenScope[] {
  return DISPATCH_TOKEN_SCOPES.filter((known) => scopes?.includes(known) ?? false);
}

/** The whole set after one box is ticked or cleared, in the order `offered` shows them. No token
 *  holds `approve` without `person`, and none holds `read` beside `approve`, since the server
 *  refuses both pairs: so ticking Approve ticks Act as you and clears Read only, clearing Act as
 *  you clears Approve, and ticking Read only clears Approve. No box is disabled for these rules. */
export function scopesAfterChoice<Id extends DispatchTokenScope>(
  offered: readonly Id[],
  held: readonly Id[],
  scope: Id,
  ticked: boolean
): Id[] {
  const next = new Set<DispatchTokenScope>(held);
  if (ticked) {
    next.add(scope);
    if (scope === "approve") {
      next.add("person");
      next.delete("read");
    }
    if (scope === "read") next.delete("approve");
  } else {
    next.delete(scope);
    if (scope === "person") next.delete("approve");
  }
  return offered.filter((each) => next.has(each));
}

export interface AgentTokens {
  tokens: UseQueryResult<AgentToken[]>;
  /** The token just minted, whose value is shown this once. */
  shown?: CreatedAgentToken;
  /** Mints a token labelled `name` holding `scopes`; a blank label sends nothing. */
  mint: (name: string, scopes: readonly DispatchTokenScope[]) => void;
  minting: boolean;
  mintFailure?: { note: string; retry: () => void; retrying: boolean };
  /** The reader wrote another label, so a lost mint is no longer the form's to report. */
  forgetLostMint: () => void;
  lost: LostMint | null;
  /** The tokens the lost mint can be, once the list has been read again. */
  candidates: AgentToken[];
  /** Revokes `token` and mints another under its label, holding the scopes it held. */
  replaceLost: (token: AgentToken) => void;
  replacing: boolean;
  revoke: (token: AgentToken) => void;
  revoking: boolean;
  /** Writes the whole set a writing token is to hold, which never holds `read`. */
  setScopes: (token: AgentToken, scopes: DispatchScope[]) => void;
  settingScopes: boolean;
}

/**
 * The reader's agent tokens and their writes: mint, revoke, and change what a writing token may
 * do. Each answer goes over any read of the list still out, asked before the write, so a late read
 * never puts back the list from before it. A mint whose answer was lost made a token whose value is
 * gone: the list is read again and the tokens it can be are offered to replace. `onMinted` empties
 * the form once a mint lands.
 */
export function useAgentTokens(onMinted: () => void): AgentTokens {
  const queryClient = useQueryClient();
  const [shown, setShown] = useState<CreatedAgentToken>();
  /** When the list was last read again after a mint whose answer was lost. */
  const [rereadAt, setRereadAt] = useState<number>();
  const tokens = useQuery({ queryKey: agentTokensQueryKey, queryFn: () => api.listAgentTokens() });
  const create = useKeyedWrite({
    inline: true,
    label: (input: {
      name: string;
      before: readonly string[];
      scopes: readonly DispatchTokenScope[];
    }) => `New agent token ${input.name}`,
    method: "POST",
    write: ({ name, scopes }, bounds) =>
      api.createAgentToken({ name, scopes: [...scopes] }, bounds),
    onSuccess: (created) => {
      onMinted();
      if (created === null) {
        // Minted, and its value, shown once only, is gone with the answer.
        setShown(undefined);
        void queryClient
          .invalidateQueries({ queryKey: agentTokensQueryKey })
          .then(() => setRereadAt(Date.now()));
        return;
      }
      const { token: _value, ...listed } = created;
      replaceQueryData<AgentToken[]>(queryClient, agentTokensQueryKey, (current = []) => [
        listed,
        ...current,
      ]);
      setShown(created);
    },
  });
  const revokeToken = useKeyedWrite({
    label: (id: string) => `Agent token ${id} revoked`,
    method: "DELETE",
    write: (id: string, bounds) => api.revokeAgentToken(id, bounds),
    onSuccess: (_result, id) => {
      replaceQueryData<AgentToken[]>(queryClient, agentTokensQueryKey, (current = []) =>
        current.map((token) =>
          token.id === id ? { ...token, revoked_at: new Date().toISOString() } : token
        )
      );
    },
  });
  const setTokenScopes = useKeyedWrite({
    label: (input: { id: string; name: string; scopes: DispatchScope[] }) =>
      `What agent token ${input.name} may do`,
    method: "PATCH",
    write: (input, bounds) => api.setAgentTokenScopes(input.id, input.scopes, bounds),
    onSuccess: (updated, input) => {
      replaceQueryData<AgentToken[]>(queryClient, agentTokensQueryKey, (current = []) =>
        current.map((token) =>
          token.id === input.id ? (updated ?? { ...token, scopes: input.scopes }) : token
        )
      );
    },
  });
  const listedIds = () => (tokens.data ?? []).map((token) => token.id);
  const mint = (name: string, scopes: readonly DispatchTokenScope[]) =>
    create.mutate({ before: listedIds(), name, scopes });
  const unanswered = create.unanswered;
  const lost: LostMint | null =
    unanswered === undefined
      ? null
      : {
          before: unanswered.variables.before,
          label: unanswered.variables.name,
          listed: rereadAt !== undefined && rereadAt >= unanswered.at,
        };

  return {
    tokens,
    shown,
    mint: (name, scopes) => {
      // An emptied form, a mint that landed, sends nothing, whatever submits it.
      if (name.trim() === "") return;
      mint(name, scopes);
    },
    minting: create.isPending,
    mintFailure: create.isError
      ? {
          note:
            stoppedNote(create, "the new agent token", "made") ??
            "Couldn't create the agent token.",
          retry: create.retry,
          retrying: create.isPending,
        }
      : undefined,
    forgetLostMint: create.forgetUnanswered,
    lost,
    candidates: lost === null ? [] : lostTokens(tokens.data, lost),
    replaceLost: (token) =>
      revokeToken.mutate(token.id, {
        onSuccess: () => mint(token.name, heldScopes(token.scopes)),
      }),
    replacing: revokeToken.isPending || create.isPending,
    revoke: (token) => revokeToken.mutate(token.id),
    revoking: revokeToken.isPending,
    setScopes: (token, scopes) => setTokenScopes.mutate({ id: token.id, name: token.name, scopes }),
    settingScopes: setTokenScopes.isPending,
  };
}
