import { DayPicker } from "@legion/ui/blocks/value-picker";
import { formatDay } from "@legion/ui/lib/format";
import type { ReactNode } from "react";

import type { IssueDetails } from "@/data/issue/issue";
import { useDueDateField } from "@/data/issue/writes/picks";
import { useFailureToast } from "./use-failure-toast";

export function DueDatePicker({
  disabled,
  issue,
}: {
  disabled: boolean;
  issue: IssueDetails;
}): ReactNode {
  const field = useDueDateField(issue);
  useFailureToast(field);
  return (
    <DayPicker disabled={disabled} label="Due date" onPick={field.set} value={field.value}>
      {field.value === null ? (
        <span className="text-muted-foreground">Add due date</span>
      ) : (
        <span className="tabular-nums">{formatDay(field.value, new Date())}</span>
      )}
    </DayPicker>
  );
}
