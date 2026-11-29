import { Button } from "@legion/ui/components/button";
import { Text } from "@legion/ui/components/text";
import type { ReactNode } from "react";

/**
 * The line under a person's message not yet made: where it stands, and the controls that act on
 * it. A failure reads in the danger colour; any other state is a status a screen reader announces.
 * Stop trying, once pressed, stays in place as Stopping… and takes no press while the attempt
 * already out settles (`loading` keeps its focus, where `disabled` would drop it).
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
      <Text
        className={failed ? "text-danger" : undefined}
        role={failed ? undefined : "status"}
        size="caption"
        tone={failed ? undefined : "muted"}
      >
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
      {stop === undefined ? null : (
        <Button loading={stop.stopping} onClick={stop.onStop} size="xs" variant="outline">
          {stop.stopping ? "Stopping…" : "Stop trying"}
        </Button>
      )}
    </div>
  );
}
