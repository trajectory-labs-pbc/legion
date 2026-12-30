import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { useRegisterCommands } from "@/commands/use-register-commands";
import type { IssueWrites } from "@/data/issue/writes/use-issue-writes";
import type { IssuePriority } from "@/data/priority";
import type { IssuePartName } from "@/navigation/issue-parts";
import { type Opening, useOneOpen } from "./one-open";

/** The fields a key opens to change. */
export type EditedField = "title" | "status" | "priority" | "labels";

/** Each field's editor, of which one at most is open. */
export type FieldEditing = (field: EditedField) => Opening;

interface IssueActions {
  closed: boolean;
  writes: Pick<IssueWrites, "pin" | "priority" | "status">;
  edit: (field: EditedField) => void;
  /** Puts the properties in the panel, where most of the fields are. */
  showProperties: () => void;
  openPart: (part: IssuePartName) => void;
}

/** A question's options take the digits themselves while the focus is among them. */
const outsideQuestions = () => document.activeElement?.closest("[data-ask-card]") == null;

const useIssueActions = defineActions(
  appCatalog,
  "issue",
  ({ closed, writes, edit, openPart, showProperties }: IssueActions) => {
    // A closed issue's status alone still changes, which reopens it.
    const editing = (field: EditedField) => ({
      enabled: !closed || field === "status",
      run: () => {
        if (field !== "title") showProperties();
        edit(field);
      },
    });
    const setPriority = (level: IssuePriority) => ({
      enabled: !closed,
      run: () => writes.priority.set(level),
      when: outsideQuestions,
    });
    const opening = (part: IssuePartName) => ({ run: () => openPart(part) });
    return {
      close: writes.status.close,
      "edit-title": editing("title"),
      labels: editing("labels"),
      "open-activity": opening("activity"),
      "open-artifacts": opening("artifacts"),
      "open-children": opening("children"),
      "open-collaborators": {
        run: () => {
          showProperties();
          openPart("collaborators");
        },
      },
      "open-conversation": opening("conversation"),
      "open-dashboard": opening("dashboard"),
      "open-decisions": opening("decisions"),
      "open-plan": opening("plan"),
      "open-spec": opening("spec"),
      "open-steps": opening("steps"),
      "open-threads": opening("conversation"),
      "open-verification": opening("verification"),
      pin: {
        label: writes.pin.pinned ? "Unpin issue" : "Pin issue",
        run: writes.pin.toggle,
        when: outsideQuestions,
      },
      priority: editing("priority"),
      reopen: writes.status.reopen,
      "set-p0": setPriority(0),
      "set-p1": setPriority(1),
      "set-p2": setPriority(2),
      "set-p3": setPriority(3),
      status: editing("status"),
    };
  }
);

/** Registers the page's commands, and holds which field is open to change, so a key and a press on
 *  the field open the same editor. */
export function useIssueCommands(actions: Omit<IssueActions, "edit">): FieldEditing {
  const editing = useOneOpen<EditedField>();
  const edit = (field: EditedField) => editing(field).onOpenChange(true);
  useRegisterCommands(appCatalog, "issue", useIssueActions({ ...actions, edit }));
  return editing;
}
