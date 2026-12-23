import { type Read, useRead } from "@/data/read";
import { api } from "@/upstream/api";

/** What upstream's list of an issue's decisions holds. */
export interface DecisionsHeld {
  readonly decided: number;
  /** The questions still to decide, by id. */
  readonly open: readonly string[];
}

/** What the issue decided and has yet to, under the key upstream's list of them reads. */
export const useDecisionsHeld = (issueKey: string): Read<DecisionsHeld> =>
  useRead(
    { queryFn: () => api.getIssueDecisions(issueKey), queryKey: ["decisions", issueKey] },
    {
      select: ({ decisions, open_questions }) => ({
        decided: decisions?.length ?? 0,
        open: (open_questions ?? []).map((ask) => ask.id),
      }),
    }
  );
