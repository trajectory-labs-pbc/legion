import { Count } from "@legion/ui/components/count";
import { LabelIconButton } from "@/commands/hotkey-tooltip";
import { ErrorIcon } from "@/commands/icons";
import type { ReadFault, RetryableFault } from "@/data/read";
import { lineOf } from "@/data/read-failure";
import { NeedsYouMark } from "@/parts/needs-you";

export interface RowCount {
  count: number | undefined;
  needsYou?: boolean;
  label?: string;
  fault?: ReadFault;
}

export function retryableFaultOf(count: RowCount | undefined): RetryableFault | undefined {
  const fault = count?.fault;
  if (fault === undefined || fault.refusal !== undefined) return undefined;
  return fault;
}

export function RowCountMark({
  className,
  count,
}: {
  className?: string;
  count: RowCount | undefined;
}) {
  if (count?.fault !== undefined) return null;
  const value = count?.count ?? 0;
  return count?.needsYou ? (
    <NeedsYouMark className={className} count={value} />
  ) : (
    <Count className={className} value={value} />
  );
}

export function CountRetry({
  className,
  fault,
  noun,
}: {
  className?: string;
  fault: RetryableFault;
  noun: string;
}) {
  const label = `${lineOf(fault, noun)} Retry`;
  return (
    <LabelIconButton
      className={className}
      label={label}
      loading={fault.retrying}
      onClick={fault.retry}
      side="right"
      variant="quiet-danger"
    >
      <ErrorIcon aria-hidden />
    </LabelIconButton>
  );
}
