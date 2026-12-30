import { ValuePicker } from "@legion/ui/blocks/value-picker";
import type { ReactNode } from "react";

import type { PriorityField } from "@/data/issue/writes/picks";
import { laneLabel, priorityLanes } from "@/data/issues/fields";
import { PriorityBars } from "@/parts/priority";
import type { Opening } from "../one-open";
import { useFailureToast } from "./use-failure-toast";

const PRIORITY_OPTIONS = priorityLanes.map((level) => ({
  glyph: <PriorityBars label={laneLabel(level)} rank={{ priority: level }} />,
  label: laneLabel(level),
  value: level,
}));

export function PriorityPicker({
  disabled,
  field,
  opening,
}: {
  disabled: boolean;
  field: PriorityField;
  opening: Opening;
}): ReactNode {
  useFailureToast(field);
  const name = laneLabel(field.value);
  return (
    <ValuePicker
      {...opening}
      disabled={disabled}
      inherited={field.from !== null}
      label="Priority"
      onPick={field.set}
      options={PRIORITY_OPTIONS}
      value={field.value}
      valueText={field.from === null ? name : `${name} from ${field.from}`}
    >
      <PriorityBars className="size-4" label={name} rank={{ priority: field.value }} />
      <span className="truncate">
        {name}
        {field.from === null ? null : (
          <span className="text-muted-foreground"> from {field.from}</span>
        )}
      </span>
    </ValuePicker>
  );
}
