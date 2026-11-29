import { Button } from "@legion/ui/components/button";
import { type ReactNode, useId } from "react";

/**
 * Stop trying, for a late send. Once pressed, and while the attempt already out settles, it reads
 * Stopping… and takes no press (`loading` keeps its focus, where `disabled` would drop it), and its
 * description says why, in upstream's words (`StopTrying`).
 */
export function StopTrying({
  onStop,
  stopping,
}: {
  onStop: () => void;
  stopping: boolean;
}): ReactNode {
  const reasonId = useId();
  return (
    <>
      <Button
        aria-describedby={stopping ? reasonId : undefined}
        loading={stopping}
        onClick={onStop}
        size="xs"
        variant="outline"
      >
        {stopping ? "Stopping…" : "Stop trying"}
      </Button>
      {stopping ? (
        <span className="sr-only" id={reasonId}>
          The attempt already sent is still out.
        </span>
      ) : null}
    </>
  );
}
