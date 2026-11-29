import { Button } from "@legion/ui/components/button";
import { Checkbox } from "@legion/ui/components/checkbox";
import { Heading } from "@legion/ui/components/heading";
import { Input } from "@legion/ui/components/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@legion/ui/components/sheet";
import { Text } from "@legion/ui/components/text";
import { XIcon } from "lucide-react";
import { type FormEvent, type ReactNode, useId, useState } from "react";

import {
  type DeliverySessionGroup,
  type SessionGroupChange,
  type SessionGroupsEditing,
  sessionGroupChanges,
  useSessionGroupsEditing,
} from "@/data/delivery-session-groups";
import { FailedWriteAlert } from "@/parts/failed-write";
import { AgentName } from "@/upstream/widgets/agent-name";

/** One group: its name, renamable, its members, each removable, and the selected sessions to
 *  add. While any change is out, each button that changes the groups waits, so a second press
 *  cannot race the one request that decides the membership. */
function GroupCard({
  group,
  editing,
  selected,
  write,
}: {
  group: DeliverySessionGroup;
  editing: SessionGroupsEditing;
  selected: readonly string[];
  write: (change: SessionGroupChange) => void;
}): ReactNode {
  const id = useId();
  const [name, setName] = useState(group.name);
  const members = group.sessions ?? [];
  const addable = selected.filter((session) => !members.includes(session));
  const trimmed = name.trim();
  return (
    <fieldset
      aria-label={group.name}
      className="flex flex-col gap-3 rounded-md border border-border p-3"
    >
      <div className="flex items-center gap-2">
        <Input
          aria-label={`Name of ${group.name}`}
          id={`${id}-name`}
          onChange={(event) => setName(event.target.value)}
          value={name}
        />
        <Button
          disabled={editing.pending || trimmed === "" || trimmed === group.name}
          onClick={() => write(sessionGroupChanges.rename(group, trimmed))}
          size="sm"
          variant="outline"
        >
          Rename
        </Button>
      </div>
      {members.length === 0 ? null : (
        <ul aria-label={`Members of ${group.name}`} className="flex flex-wrap gap-1">
          {members.map((session) => {
            const member = editing.sessionOf(session);
            return (
              <li
                className="flex h-6 max-w-full items-center gap-1 rounded-badge border border-border pl-2"
                key={session}
              >
                <AgentName
                  className="min-w-0 truncate"
                  sessionId={session}
                  storedTitle={member.storedTitle}
                />
                <Button
                  aria-label={`Remove ${member.text}`}
                  disabled={editing.pending}
                  onClick={() => write(sessionGroupChanges.remove(group, member))}
                  size="icon-xs"
                  variant="ghost"
                >
                  <XIcon aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex gap-2">
        <Button
          disabled={editing.pending || addable.length === 0}
          onClick={() => write(sessionGroupChanges.add(group, addable))}
          size="sm"
          variant="outline"
        >
          Add selected
        </Button>
        <Button
          disabled={editing.pending}
          onClick={() => write(sessionGroupChanges.delete(group))}
          size="sm"
          variant="quiet-danger"
        >
          Delete group
        </Button>
      </div>
    </fieldset>
  );
}

/**
 * The session groups, as upstream's editor keeps them, in a sheet at the right edge: the window's
 * sessions with their pull request counts and groups, to tick and name as a new group, and every
 * group, to rename, add the ticked sessions to, remove members from, or delete. A refusal shows
 * as Dispatch wrote it, naming the change it refused.
 */
export function SessionGroupsSheet({
  open,
  onOpenChange,
  groups,
  titles,
  counts,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: readonly DeliverySessionGroup[];
  titles: Readonly<Record<string, string>>;
  counts: Readonly<Record<string, number>>;
}): ReactNode {
  const id = useId();
  const editing = useSessionGroupsEditing({ groups, titles, counts });
  const [selected, setSelected] = useState<string[]>([]);
  const [name, setName] = useState("");
  // Each change that lands clears the ticks, as upstream's does.
  const write = (change: SessionGroupChange, then?: () => void) =>
    editing.send(change, () => {
      setSelected([]);
      then?.();
    });
  const create = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Made either way, an answer lost included, so the name goes and a second press makes nothing.
    write(sessionGroupChanges.create(name.trim(), selected), () => setName(""));
  };
  const toggle = (session: string, on: boolean) =>
    setSelected((current) =>
      on ? [...current, session] : current.filter((other) => other !== session)
    );
  return (
    <Sheet onOpenChange={onOpenChange} open={open}>
      <SheetContent
        className="w-full overflow-y-auto sm:max-w-md"
        closeLabel="Close session groups"
      >
        <SheetHeader>
          <SheetTitle>Session groups</SheetTitle>
          <SheetDescription>
            A group is one Parent agent: every pull request its sessions wrote first counts under
            the group's name. A session can be in one group.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-6 px-4 pb-4">
          <section aria-labelledby={`${id}-sessions`} className="flex flex-col gap-3">
            <Heading id={`${id}-sessions`} size="group">
              Sessions in this window
            </Heading>
            {editing.sessions.length === 0 ? (
              <Text render={<p />} tone="muted">
                No session wrote a pull request in this window.
              </Text>
            ) : (
              <ul aria-labelledby={`${id}-sessions`} className="flex flex-col gap-1">
                {editing.sessions.map((row) => (
                  <li className="flex min-h-8 items-center gap-2" key={row.session}>
                    {/* The checkbox's label keeps the name; the agent's live link sits beside it. */}
                    <AgentName
                      className="flex min-w-0 flex-1 items-center"
                      control={(agentName) => (
                        // biome-ignore lint/a11y/noLabelWithoutControl: the Checkbox is its control.
                        <label
                          className="flex min-w-0 flex-1 items-center gap-2"
                          title={row.session}
                        >
                          <Checkbox
                            aria-label={row.text}
                            checked={selected.includes(row.session)}
                            onCheckedChange={(on) => toggle(row.session, on)}
                          />
                          <span className="min-w-0 truncate">{agentName}</span>
                        </label>
                      )}
                      kind="control"
                      sessionId={row.session}
                      storedTitle={row.storedTitle}
                    />
                    <Text className="shrink-0" size="caption" tone="muted">
                      {row.prs === 1 ? "1 PR" : `${row.prs} PRs`}
                      {row.group === undefined ? "" : ` · ${row.group}`}
                    </Text>
                  </li>
                ))}
              </ul>
            )}
            <form aria-label="New group" className="flex items-center gap-2" onSubmit={create}>
              <Input
                aria-label="New group name"
                onChange={(event) => {
                  editing.forgetUnanswered();
                  setName(event.target.value);
                }}
                placeholder="Group name"
                value={name}
              />
              <Button
                disabled={name.trim() === "" || selected.length === 0 || editing.pending}
                size="sm"
                type="submit"
                variant="outline"
              >
                Create group
              </Button>
            </form>
            {editing.madeUnanswered === undefined ? null : (
              <Text render={<p />} role="status" size="caption" tone="muted">
                {editing.madeUnanswered} was made, but Dispatch lost its answer, so it may take a
                moment to appear.
              </Text>
            )}
          </section>
          {editing.failure === undefined ? null : (
            <FailedWriteAlert failure={{ note: editing.failure }} />
          )}
          {groups.length === 0 ? null : (
            <section aria-labelledby={`${id}-groups`} className="flex flex-col gap-3">
              <Heading id={`${id}-groups`} size="group">
                Groups
              </Heading>
              {groups.map((group) => (
                <GroupCard
                  editing={editing}
                  group={group}
                  key={`${group.id}:${group.updated_at}`}
                  selected={selected}
                  write={(change) => write(change)}
                />
              ))}
            </section>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
