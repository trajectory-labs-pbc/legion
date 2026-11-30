import type { ReactNode } from "react";
import { panelMotion } from "#registry/legion/lib/overlay-styles";
import { Alert, AlertAction, AlertTitle } from "#registry/legion/ui/alert";
import { Button } from "#registry/legion/ui/button";

/** A write that failed, announced in a compact danger alert, with the Retry of the press it is
 *  about when a retry can succeed. It fades in (MO2). */
function FailureNotice({
  note,
  retry,
  retrying,
}: {
  /** One sentence: what failed, and the server's reason. */
  note: ReactNode;
  retry?: () => void;
  retrying?: boolean;
}) {
  return (
    <Alert className={panelMotion} size="compact" variant="danger">
      <AlertTitle>{note}</AlertTitle>
      {retry === undefined ? null : (
        <AlertAction>
          <Button loading={retrying} onClick={retry} size="xs" variant="outline">
            Retry
          </Button>
        </AlertAction>
      )}
    </Alert>
  );
}

export { FailureNotice };
