import { writeFailureNote } from "@/data/write-failure-note";
import type { IssueHeaderWrites } from "@/upstream/logic/issue";
import type { ReportedWrite } from "./field";

/** Gives the issue up for the session that holds it. */
export interface ReleaseWrite extends ReportedWrite {
  readonly saving: boolean;
  readonly run: () => void;
}

export const releaseWrite = (
  { releaseClaim }: Pick<IssueHeaderWrites, "releaseClaim">,
  issueKey: string
): ReleaseWrite => ({
  failure: releaseClaim.isError
    ? {
        retry: releaseClaim.retry,
        text: writeFailureNote(releaseClaim.error, {
          anew: "Retry releases it again.",
          refused: () => "Could not release the issue.",
          what: "the release",
        }),
      }
    : undefined,
  run: () => releaseClaim.mutate(issueKey),
  saving: releaseClaim.isPending,
});
