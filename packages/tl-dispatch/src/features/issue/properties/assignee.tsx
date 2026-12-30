import { ValuePicker } from "@legion/ui/blocks/value-picker";
import { type ReactNode, useMemo } from "react";

import { PersonIcon } from "@/commands/icons";
import type { IssueDetails } from "@/data/issue/issue";
import { useAssignableLogins, useAssigneeField } from "@/data/issue/writes/picks";
import { HolderMark } from "@/parts/issue-row";
import { useFailureToast } from "./use-failure-toast";

/** Nobody, then each person the issue can go to. */
function useAssigneeOptions(login: string | null) {
  const people = useAssignableLogins();
  return useMemo(() => {
    const known = people.state === "ready" ? people.data : [];
    // The person who holds it stays a choice, though the list no longer names them.
    const logins = login === null || known.includes(login) ? known : [login, ...known];
    return [
      { glyph: <PersonIcon aria-hidden />, label: "No assignee", value: null },
      ...logins.map((each) => ({
        glyph: <HolderMark holder={{ kind: "assignee", name: each }} />,
        label: each,
        value: each,
      })),
    ];
  }, [people, login]);
}

export function AssigneePicker({
  disabled,
  issue,
}: {
  disabled: boolean;
  issue: IssueDetails;
}): ReactNode {
  const field = useAssigneeField(issue);
  useFailureToast(field);
  const login = field.value;
  const options = useAssigneeOptions(login);
  return (
    <ValuePicker
      disabled={disabled}
      label="Assignee"
      onPick={field.set}
      options={options}
      value={login}
    >
      {login === null ? (
        <span className="text-muted-foreground">Add assignee</span>
      ) : (
        <>
          <HolderMark holder={{ kind: "assignee", name: login }} />
          <span className="truncate">{login}</span>
        </>
      )}
    </ValuePicker>
  );
}
