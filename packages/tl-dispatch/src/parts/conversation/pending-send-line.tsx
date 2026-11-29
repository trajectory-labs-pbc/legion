import { Button } from "@legion/ui/components/button";
import { Text } from "@legion/ui/components/text";
import type { ReactNode } from "react";
import { StopTrying } from "./stop-trying";

/**
 * The line under a person's message not yet made: where it stands, and the controls that act on
 * it. A failure reads in the danger colour; any other state is a status a screen reader announces.
 * Stop trying, once pressed, reads Stopping… and takes no press (`StopTrying`).
 */
export function PendingSendLine({
  text,
  failed,
  onRetry,
  onDiscard,
  stop,
}: {
  text: string;
  failed: boolean;
  /** Absent when the message cannot be sent again. */
  onRetry?: () => void;
  /** Absent when the message is already out. */
  onDiscard?: () => void;
  stop?: { readonly onStop: () => void; readonly stopping: boolean };
}): ReactNode {
  return (
    <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
      <Text role={failed ? undefined : "status"} size="caption" tone={failed ? "danger" : "muted"}>
        {text}
      </Text>
      {onRetry === undefined ? null : (
        <Button onClick={onRetry} size="xs" variant="outline">
          Retry
        </Button>
      )}
      {onDiscard === undefined ? null : (
        <Button onClick={onDiscard} size="xs" variant="outline">
          Discard
        </Button>
      )}
      {stop === undefined ? null : <StopTrying {...stop} />}
    </div>
  );
}
