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
    select: ({ decisions, open_questions }) => ({
      decided: decisions?.length ?? 0,
      open: (open_questions ?? []).map((ask) => ask.id),
    }),
  });
