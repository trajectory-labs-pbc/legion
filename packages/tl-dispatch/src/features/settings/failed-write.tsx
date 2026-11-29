import { Alert, AlertAction, AlertTitle } from "@legion/ui/components/alert";
import { Button } from "@legion/ui/components/button";
import { panelMotion } from "@legion/ui/lib/overlay-styles";
import type { ReactNode } from "react";

/** A settings write that failed, announced, with the Retry of the press it is about. */
export function FailedWriteAlert({
  failure,
}: {
  failure: { note: string; retry?: () => void; retrying?: boolean };
}): ReactNode {
  return (
    <Alert className={panelMotion} size="compact" variant="danger">
      <AlertTitle>{failure.note}</AlertTitle>
      {failure.retry === undefined ? null : (
        <AlertAction>
          <Button loading={failure.retrying} onClick={failure.retry} size="xs" variant="outline">
            Retry
          </Button>
        </AlertAction>
      )}
    </Alert>
  );
}
