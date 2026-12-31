import { ValuesPicker } from "@legion/ui/blocks/value-picker";
import { Badge } from "@legion/ui/ui/badge";
import type { ReactNode } from "react";

import type { IssueDetails } from "@/data/issue/issue";
import type { IssueField } from "@/data/issue/writes/field";
import { LABEL_LIMITS, ownRepoLabel, useProjectLabels } from "@/data/issue/writes/labels";
import type { Opening } from "../one-open";

export function LabelsPicker({
  disabled,
  field,
  issue,
  opening,
}: {
  disabled: boolean;
  field: IssueField<readonly string[]>;
  issue: IssueDetails;
  opening: Opening;
}): ReactNode {
  const known = useProjectLabels(issue.project, opening.open);
  return (
    <ValuesPicker
      {...opening}
      {...LABEL_LIMITS}
      className="h-auto min-h-control-sm flex-wrap gap-1 py-1"
      disabled={disabled}
      error={known.state === "error" ? "Could not load project labels." : undefined}
      label="Labels"
      onSave={field.set}
      options={known.state === "ready" ? known.data : []}
      uncounted={ownRepoLabel(issue)}
      values={field.value}
    >
      {field.value.length === 0 ? (
        <span className="text-muted-foreground">Add labels</span>
      ) : (
        field.value.map((label) => (
          <Badge className="max-w-full" key={label} variant="outline">
            <span className="truncate">{label}</span>
          </Badge>
        ))
      )}
    </ValuesPicker>
  );
}
