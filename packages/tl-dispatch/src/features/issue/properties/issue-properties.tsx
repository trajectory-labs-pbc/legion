import { PropertiesPanel, Property } from "@legion/ui/blocks/properties-panel";
import type { ReactNode } from "react";

import { type IssueDetails, isClosed } from "@/data/issue/issue";
import type { IssueWrites } from "@/data/issue/writes/use-issue-writes";
import type { FieldEditing } from "../use-issue-commands";
import { AssigneePicker } from "./assignee";
import { DueDatePicker } from "./due-date";
import { LabelsPicker } from "./labels";
import { PriorityPicker } from "./priority";
import { StatusPicker } from "./status";
import { WorkProperties } from "./work";

/** The issue's facts, each changed where it stands. A relation with nothing in it is not drawn; a
 *  fact a reader sets shows how to add it. */
export function IssueProperties({
  editing,
  issue,
  writes,
}: {
  editing: FieldEditing;
  issue: IssueDetails;
  writes: Pick<IssueWrites, "labels" | "priority" | "release" | "status">;
}): ReactNode {
  const closed = isClosed(issue);
  return (
    <PropertiesPanel groups={<WorkProperties issue={issue} release={writes.release} />}>
      <Property label="Status">
        <StatusPicker field={writes.status} opening={editing("status")} />
      </Property>
      <Property label="Priority">
        <PriorityPicker disabled={closed} field={writes.priority} opening={editing("priority")} />
      </Property>
      <Property label="Assignee">
        <AssigneePicker disabled={closed} issue={issue} />
      </Property>
      <Property label="Due date">
        <DueDatePicker disabled={closed} issue={issue} />
      </Property>
      <Property label="Labels" wraps>
        <LabelsPicker
          disabled={closed}
          field={writes.labels}
          issue={issue}
          opening={editing("labels")}
        />
      </Property>
    </PropertiesPanel>
  );
}
