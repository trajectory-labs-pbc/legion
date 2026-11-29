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
      quiet
      value={control.value}
    />
  );
}

/**
 * The composer's foot-row controls before Send: at the left how a message is delivered, a quiet
 * menu led by its glyph, as a chat's tool menu sits; at the right, beside Send, the question mark
 * that says what the box does.
 */
export function ComposerTools({ conversation }: { conversation: Conversation }): ReactNode {
  const { delivery } = conversation;
  return (
    <>
      <PickerMenu
        groups={[{ label: "Deliver as", options: delivery.modes }]}
        icon={CornerDownRightIcon}
        name="Delivery mode"
        onPick={delivery.pick}
        value={delivery.mode}
      />
      <span className="ml-auto flex items-center gap-1">
        <ComposerHelp hint={conversation.hint} notice={conversation.settings.notice} />
      </span>
    </>
  );
}

/** What the line under the box says, in two words, of why the session offers less than both
 *  pickers: a session that reports no settings has no thinking level to show. */
export function settingsNoticeWords(controls: Conversation["settings"]["controls"]): string {
  return controls.thinking === undefined ? "Settings not reported" : "Set at its terminal";
}

/** Why the session offers less than both pickers, short and muted at the line's right end, the
 *  whole sentence in its tooltip; the help panel says it too. */
export function SettingsNotice({
  notice,
  controls,
}: {
  notice: string | undefined;
  controls: Conversation["settings"]["controls"];
}): ReactNode {
  if (notice === undefined) return null;
  return (
    <LabelTooltip label={notice}>
      <Text className="px-2" size="caption" tone="muted">
        {settingsNoticeWords(controls)}
      </Text>
    </LabelTooltip>
  );
}

/** The session's model and thinking level, as the caption line's right end shows them: each a
 *  quiet menu where the session takes a switch from here, and its value alone where it does not;
 *  then, where it offers less than both pickers, why, in short. */
export function ComposerSettings({ conversation }: { conversation: Conversation }): ReactNode {
  const { settings } = conversation;
  return (
    <>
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
      <SettingsNotice controls={settings.controls} notice={settings.notice} />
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
        <Text className="min-w-0 truncate font-mono" size="caption" tone="muted">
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
 * The one caption line under the box, as a chat's sits: where the session runs at its left, and
 * the session's settings (`settings`) at its right. The hint on how each reference door opens and
 * who a pick tells (`hint`) is hidden here, under the id the box names as its description; the
 * help panel shows it.
 */
export function ComposerLines({
  hint,
  place,
  settings,
}: {
  hint: { readonly id: string; readonly text: string };
  place: Conversation["place"];
  settings?: ReactNode;
}): ReactNode {
  return (
    <div className="flex min-w-0 items-center gap-3" data-slot="composer-caption">
      <PlaceLine place={place} />
      <span className="sr-only" id={hint.id}>
        {hint.text}
      </span>
      {/* Each setting is padded as a control is, so the end is pulled out by that padding and
          its words end on the box's edge, as the place's words start on it (GP2). */}
      <span className="-mr-2 ml-auto flex shrink-0 items-center">{settings}</span>
    </div>
  );
}

/** The line above the box on the latest switch of the session's settings: where it stands,
 *  quoting the session's answer. It stands over the box, as its other notices do, so the line
 *  under it stays one. */
export function ComposerStatus({
  status,
}: {
  status: Conversation["settings"]["status"];
}): ReactNode {
  if (status === undefined) return null;
  return (
    <Text className="break-words whitespace-pre-wrap" role="status" size="caption" tone="muted">
      {status.words}
      {status.reply?.body}
    </Text>
  );
}
