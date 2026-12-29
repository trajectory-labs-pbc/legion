import { Alert, AlertTitle } from "@legion/ui/ui/alert";
import { type WriteFailureText, writeFailureNote } from "./write-failure-note";

export function WriteFailure({
  error,
  id,
  ...text
}: WriteFailureText & { error: unknown; id?: string }) {
  return (
    <Alert id={id} size="compact" variant="danger">
      <AlertTitle>{writeFailureNote(error, text)}</AlertTitle>
    </Alert>
  );
}
