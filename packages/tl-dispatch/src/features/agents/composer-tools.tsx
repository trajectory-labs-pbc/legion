import { Text } from "@legion/ui/components/text";
import { TriggerList, triggerRowId } from "@legion/ui/components/trigger-list";
import { CornerDownRightIcon } from "lucide-react";
import type { ReactNode } from "react";

import { LabelTooltip } from "@/commands/hotkey-tooltip";

import type { useAgentConversation } from "@/data/agent-conversation";
import type { SettingControl, SwitchRequest } from "@/data/session-settings";
import { ComposerHelp, type ComposerList, PickerMenu } from "@/parts/conversation";

type Conversation = ReturnType<typeof useAgentConversation>;

/** The key that lists a reference row's parts, as its control does (upstream's picker keys). */
export const PARTS_KEY = "Right arrow";

/** The tooltip of the machine's name in the row under the box. */
export const MACHINE_LABEL = "The machine this session runs on";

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
      <LabelTooltip label={name}>
        <Text className="max-w-56 truncate px-2" size="caption" tone="muted">
          {control.text}
        </Text>
      </LabelTooltip>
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
 * The composer's foot-row controls before Send, as shadcn's Model Selector sets them: at the left
 * how a message is delivered, a quiet menu led by its glyph, then the session's model and its
 * thinking level, each a menu where the session takes a switch from here and its value alone where
 * it does not. At the right, beside Send, stands the question mark that says what the box does.
 */
export function ComposerTools({ conversation }: { conversation: Conversation }): ReactNode {
  const { delivery, settings } = conversation;
  return (
    <>
      <PickerMenu
        groups={[{ label: "Deliver as", options: delivery.modes }]}
        icon={CornerDownRightIcon}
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
      <span className="ml-auto flex items-center gap-1">
        <ComposerHelp hint={conversation.hint} />
      </span>
    </>
  );
}

/** The row of facts under the box: the machine and the working directory the session runs in,
 *  or that a current list no longer holds it. */
function PlaceLine({ place }: { place: Conversation["place"] }): ReactNode {
  if (place === undefined) return null;
  if (place.kind === "unlisted") {
    return (
      <Text size="caption" tone="muted">
        Not in the live session list — it may have ended.
      </Text>
    );
  }
  return (
    <span className="flex min-w-0 items-baseline gap-3">
      <LabelTooltip label={MACHINE_LABEL}>
        <Text className="shrink-0" size="caption" tone="muted">
          {place.host}
        </Text>
      </LabelTooltip>
      <LabelTooltip label={place.dir}>
        <Text className="min-w-0 truncate" size="caption" tone="muted">
          {place.dir}
        </Text>
      </LabelTooltip>
    </span>
  );
}

/** The list above the box while one is open, under the list id `id`: the references `@`, `#` or
 *  `[[` opened, else the `/` commands. */
export function composerList(conversation: Conversation, id: string): ComposerList | undefined {
  const { references, slash } = conversation;
  if (references.open) {
    return {
      id,
      activeId: references.rows.length === 0 ? undefined : triggerRowId(id, references.active),
      element: (
        <TriggerList
          active={references.active}
          id={id}
          label="References"
          notes={references.notes}
          onHighlight={references.highlight}
          onPick={references.pick}
          rows={references.rows.map((row, index) => ({
            id: row.id,
            label: row.label,
            description: row.detail,
            group: row.group,
            action:
              row.parts === undefined
                ? undefined
                : { label: row.parts, key: PARTS_KEY, onPress: () => references.openParts(index) },
          }))}
        />
      ),
    };
  }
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

/**
 * The lines under the box: where the session runs, where the latest switch stands, quoting the
 * session's answer, and why the session shows less than both pickers. The hint on how each
 * reference door opens and who a pick tells (`hint`) is hidden here, under the id the box names
 * as its description; the help panel shows it.
 */
export function ComposerLines({
  status,
  notice,
  hint,
  place,
}: {
  status: Conversation["settings"]["status"];
  notice: string | undefined;
  hint: { readonly id: string; readonly text: string };
  place: Conversation["place"];
}): ReactNode {
  return (
    <div className="flex flex-col gap-1">
      <PlaceLine place={place} />
      <span className="sr-only" id={hint.id}>
        {hint.text}
      </span>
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
