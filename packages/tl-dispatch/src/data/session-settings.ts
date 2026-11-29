import { useQueryClient } from "@tanstack/react-query";

import { agentMessageRequest, apiErrorMessage } from "@/upstream/api";
import type { Message } from "@/upstream/contract";
import { useSessionSwitch } from "@/upstream/data-hooks";
import {
  type AgentConversation,
  type SessionSettingsView,
  type SwitchRequest,
  type SwitchStatus,
  sessionSettingsView,
  switchMessageInput,
} from "@/upstream/logic/agents";
import { agentMessagesQuery } from "@/upstream/queries";
import { SendStoppedError, stoppedWriteNote, useKeyedWrite } from "@/upstream/writes";

export type { SwitchRequest } from "@/upstream/logic/agents";

/** A group of a picker's values: a provider's models, or the values no provider names. */
export interface PickerGroup {
  readonly label: string | undefined;
  readonly values: readonly string[];
}

/** One of the session's settings under the box: a picker that switches it, or its value alone. */
export type SettingControl =
  | { readonly kind: "picker"; readonly value: string | undefined; readonly groups: PickerGroup[] }
  | { readonly kind: "text"; readonly text: string };

/** The session's model and thinking level as the row under the box draws them. */
export interface SettingsControls {
  readonly model: SettingControl | undefined;
  readonly thinking: SettingControl | undefined;
}

/** The values a picker offers: the session's list, with the current value added when the list
 *  lacks it (a fallback model can be one the session does not list), so the picker always shows
 *  what the session runs. */
function withCurrent(list: readonly string[], current: string | undefined): readonly string[] {
  return current === undefined || list.includes(current) ? list : [...list, current];
}

/** The models a picker offers, in the session's order: first the ids with no provider before a
 *  `/`, then a group for each provider, in the order each first appears. */
export function modelGroups(models: readonly string[], current: string | undefined): PickerGroup[] {
  const loose: string[] = [];
  const providers = new Map<string, string[]>();
  for (const id of withCurrent(models, current)) {
    const slash = id.indexOf("/");
    if (slash <= 0) {
      loose.push(id);
      continue;
    }
    const provider = id.slice(0, slash);
    providers.set(provider, [...(providers.get(provider) ?? []), id]);
  }
  return [
    ...(loose.length === 0 ? [] : [{ label: undefined, values: loose }]),
    ...[...providers].map(([label, values]) => ({ label, values })),
  ];
}

/**
 * What the row under the box shows of the session's model and thinking level, from upstream's
 * `sessionSettingsView`: a model picker where the session reports its settings and runs `/model`
 * from Dispatch, else the model it reports or its last turn's, as text; a thinking-level picker
 * where it runs `/effort`, else the level as text, "no adjustable thinking" for a model with
 * none, and nothing for a session that reports no settings.
 */
export function settingsControls(view: SessionSettingsView): SettingsControls {
  if (!view.reported) {
    return {
      model: view.model === undefined ? undefined : { kind: "text", text: view.model },
      thinking: undefined,
    };
  }
  const { model, models, thinking } = view.settings;
  return {
    model: view.modelPicker
      ? { kind: "picker", value: model, groups: modelGroups(models, model) }
      : model === undefined
        ? undefined
        : { kind: "text", text: model },
    thinking:
      thinking === null
        ? { kind: "text", text: "no adjustable thinking" }
        : view.thinkingPicker
          ? {
              kind: "picker",
              value: thinking.level ?? undefined,
              groups: [
                {
                  label: undefined,
                  values: withCurrent(thinking.levels, thinking.level ?? undefined),
                },
              ],
            }
          : { kind: "text", text: thinking.level ?? "model default" },
  };
}

/** What the page says of a switch Dispatch refused, or one the person stopped: it offers no
 *  Retry, since picking again is a switch of its own. */
export function switchRefusalText(refusal: Error): string {
  return refusal instanceof SendStoppedError
    ? stoppedWriteNote("the switch", "sent", {
        anew: "Picking a model or thinking level again sends a new switch.",
      })
    : `Could not send: ${apiErrorMessage(refusal, "could not reach the session")}`;
}

/**
 * The session's model and thinking level and the switch of them, as upstream's live view runs it:
 * a pick is a person's Send of `/model <id>` or `/effort <level>` (`switchMessageInput`), its own
 * keyed write in the session's line, and `useSessionSwitch` follows the session's answer, one
 * switch at a time. While one is out or waits for that answer, `pending` holds the pickers and
 * Send. A refused switch says why (`refusal`), and the line on the latest one (`status`) says
 * what the session answered, or that it did not within the deadline.
 */
export function useSessionSettings({
  sessionId,
  agentName,
  stream,
  stored,
}: {
  sessionId: string;
  agentName: string;
  /** The session's stream, as `useAgentStream` reads it. */
  stream: { conversation: AgentConversation; responding: boolean | undefined; replays: number };
  stored: Parameters<typeof useSessionSwitch>[1];
}): {
  controls: SettingsControls;
  notice: string | undefined;
  status: SwitchStatus | undefined;
  refusal: string | undefined;
  pending: boolean;
  pick: (request: SwitchRequest) => void;
} {
  const view = sessionSettingsView(stream.conversation, stream.responding, stream.replays);
  const sessionSwitch = useSessionSwitch(sessionId, stored);
  const queryClient = useQueryClient();
  const write = useKeyedWrite<Message, { request: SwitchRequest; session: string }>({
    inline: true,
    label: ({ request }) =>
      request.kind === "model"
        ? `Switch ${agentName}'s model to ${request.value}`
        : `Switch ${agentName}'s thinking level to ${request.value}`,
    onSuccess: (_message, { session }) => {
      void queryClient.invalidateQueries({ queryKey: agentMessagesQuery(session).queryKey });
    },
    target: ({ session }) => `session:${session}`,
    request: ({ request, session }) => agentMessageRequest(session, switchMessageInput(request)),
  });
  const mine = write.variables?.session === sessionId;
  return {
    controls: settingsControls(view),
    notice: view.notice,
    status: sessionSwitch.status,
    refusal: write.isError && mine ? switchRefusalText(write.error) : undefined,
    pending: sessionSwitch.pending || (write.isPending && mine),
    // A refused switch is not lost: `refusal` shows it, from the write's own error.
    pick: (request) =>
      void sessionSwitch
        .run(request, () => write.mutateAsync({ request, session: sessionId }))
        .catch(() => undefined),
  };
}
