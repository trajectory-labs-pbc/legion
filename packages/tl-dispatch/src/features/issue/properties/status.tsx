import { ValuePicker } from "@legion/ui/blocks/value-picker";
import type { ReactNode } from "react";

import type { IssueField } from "@/data/issue/writes/field";
import { issueStatuses, statusText } from "@/data/issues/fields";
import { StatusGlyph } from "@/parts/status";
import type { Opening } from "../one-open";

const STATUS_OPTIONS = issueStatuses.map((status) => ({
  glyph: <StatusGlyph status={status} />,
  label: statusText(status),
  value: status,
}));

export function StatusPicker({
  field,
  opening,
}: {
  field: IssueField<string>;
  opening: Opening;
}): ReactNode {
  return (
    <ValuePicker
      {...opening}
      label="Status"
      onPick={field.set}
      options={STATUS_OPTIONS}
      value={field.value}
    >
      <StatusGlyph className="size-4" status={field.value} />
      <span className="truncate">{statusText(field.value)}</span>
    </ValuePicker>
  );
}
