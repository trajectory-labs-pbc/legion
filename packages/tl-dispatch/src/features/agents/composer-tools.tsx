import { Text } from "@legion/ui/components/text";
import type { KeyboardEvent, ReactNode } from "react";

import type { useAgentConversation } from "@/data/agent-conversation";
import type { SettingControl, SwitchRequest } from "@/data/session-settings";
import { type ComposerList, PickerMenu, TriggerList, triggerRowId } from "@/parts/conversation";

type Conversation = ReturnType<typeof useAgentConversation>;

/** One of the session's settings: its picker, or its value as text. */
function Setting({
  control,
  kind,
  name,
  empty,
  held,
  onPick,
}: {
  control: SettingControl | undefined;
  kind: SwitchRequest["kind"];
  name: string;
  empty: string;
  held: boolean;
  onPick: (request: SwitchRequest) => void;
}): ReactNode {
  if (control === undefined) return null;
  if (control.kind === "text") {
    return (
      <Text className="max-w-56 truncate px-2" size="caption" title={name} tone="muted">
        {control.text}
      </Text>
    );
  }
  return (
    <PickerMenu
      empty={empty}
      groups={control.groups.map((group) => ({
        label: group.label,
        options: group.values.map((value) => ({ value, label: value })),
      }))}
      held={held}
      name={name}
      onPick={(value) => onPick({ kind, value })}
      value={control.value}
    />
  );
}

/**
 * The composer's foot-row controls before Send, as shadcn's Model Selector sets them: how a
 * message is delivered, then the session's model and its thinking level, each a menu where the
 * session takes a switch from here and its value alone where it does not.
 */
export function ComposerTools({ conversation }: { conversation: Conversation }): ReactNode {
  const { delivery, settings } = conversation;
  return (
    <>
      <PickerMenu
        groups={[{ label: "Deliver as", options: delivery.modes }]}
        name="Delivery mode"
        onPick={delivery.pick}
        value={delivery.mode}
      />
      <Setting
        control={settings.controls.model}
        empty="no model selected"
        held={settings.pending}
        kind="model"
        name="Model"
        onPick={settings.pick}
      />
      <Setting
        control={settings.controls.thinking}
        empty="model default"
        held={settings.pending}
        kind="thinking"
        name="Thinking level"
        onPick={settings.pick}
      />
    </>
  );
}

/** The `/` list above the box while it is open, under the list id `id`. */
export function slashList(conversation: Conversation, id: string): ComposerList | undefined {
  const { slash } = conversation;
  if (!slash.open) return undefined;
  return {
    id,
    activeId: triggerRowId(id, slash.active),
    element: (
      <TriggerList
        active={slash.active}
        id={id}
        label="Slash commands"
        onHighlight={slash.highlight}
        onPick={slash.pick}
        rows={slash.rows.map((row) => ({
          id: row.name,
          label: row.label,
          mark: row.terminalOnly ? "terminal only" : undefined,
          description: row.description,
        }))}
      />
    ),
  };
}

/** A key in the box: an open list takes the arrows, Enter, Tab and Escape before Send does.
 *  A key that is part of an input method's composition, or held with a modifier, is the box's. */
export function listKeys(press: (key: string) => boolean) {
  return (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const modified = event.shiftKey || event.altKey || event.ctrlKey || event.metaKey;
    if (event.nativeEvent.isComposing || modified) return;
    if (press(event.key)) event.preventDefault();
  };
}

/**
 * The lines under the box: where the latest switch stands, quoting the session's answer, and why
 * the session shows less than both pickers.
 */
export function ComposerLines({
  status,
  notice,
}: {
  status: Conversation["settings"]["status"];
  notice: string | undefined;
}): ReactNode {
  if (status === undefined && notice === undefined) return null;
  return (
    <div className="flex flex-col gap-1 px-3">
      {status === undefined ? null : (
        <Text className="break-words whitespace-pre-wrap" role="status" size="caption" tone="muted">
          {status.words}
          {status.reply?.body}
        </Text>
      )}
      {notice === undefined ? null : (
        <Text size="caption" tone="muted">
          {notice}
        </Text>
      )}
    </div>
  );
}
