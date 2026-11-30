import { FailureNotice } from "@legion/ui/blocks/failure-notice";
import { type WriteFailureText, writeFailureNote } from "./write-failure-note";

/** A failed write, announced: what the surface says of it, in a compact danger alert. */
export function WriteFailure({ error, ...text }: WriteFailureText & { error: unknown }) {
  return <FailureNotice note={writeFailureNote(error, text)} />;
}
