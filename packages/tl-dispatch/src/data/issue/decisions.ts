import { type Read, useRead } from "@/data/read";
import { issueDecisionsQuery } from "@/upstream/queries";

/** What upstream's list of an issue's decisions holds. */
export interface DecisionsHeld {
  readonly decided: number;
  /** The questions still to decide, by id. */
  readonly open: readonly string[];
}

/** What the issue decided and has yet to, from the read of upstream's list of them. */
export const useDecisionsHeld = (issueKey: string): Read<DecisionsHeld> =>
  useRead(issueDecisionsQuery(issueKey, true), {
    select: ({ entries }) => ({
      // An agent's decision, or a question a person answered: one still open or declined is none.
      decided: (entries ?? []).filter(
        ({ answered_at, node }) => node.kind !== "ask" || answered_at !== null
      ).length,
      open: (entries ?? [])
        .filter(({ answer_state }) => answer_state === "open")
        .map(({ node }) => node.id),
    }),
  });
