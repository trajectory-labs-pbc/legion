import { describe, expect, test } from "bun:test";
import { QueryClientProvider } from "@tanstack/react-query";
import { waitFor } from "@testing-library/react";
import { http } from "msw";

import { ApiError } from "@/upstream/api";
import type { SessionSettingsView } from "@/upstream/logic/agents";
import { SendStoppedError } from "@/upstream/writes";
import { mount } from "../../tests/mount";
import { json } from "../../tests/network";
import { settle } from "../../tests/react";
import { answerRequests } from "../../tests/upstream";
import { signedInClient } from "../../tests/writes";
import { composerPlaceholder } from "./agent-conversation";
import { settingsControls, switchRefusalText, useSessionSettings } from "./session-settings";

type Reported = Extract<SessionSettingsView, { reported: true }>;

function reported(
  settings: Partial<Omit<Reported["settings"], "v" | "kind" | "seq" | "reported">>,
  pickers: { model: boolean; thinking: boolean }
): SessionSettingsView {
  return {
    modelPicker: pickers.model,
    notice: undefined,
    reported: true,
    settings: {
      kind: "settings",
      models: [],
      reported: true,
      seq: 1,
      thinking: null,
      v: 1,
      ...settings,
    },
    thinkingPicker: pickers.thinking,
  };
}

const BOTH = { model: true, thinking: true };

describe("settingsControls", () => {
  test("LV-52 a session that reports nothing shows its last turn's model as text, and no thinking", () => {
    expect(
      settingsControls({ model: "anthropic/opus", notice: undefined, reported: false })
    ).toEqual({ model: { kind: "text", text: "anthropic/opus" }, thinking: undefined });
    expect(settingsControls({ model: undefined, notice: undefined, reported: false })).toEqual({
      model: undefined,
      thinking: undefined,
    });
  });

  test("LV-52 a session that switches only at its terminal shows its model and level as text", () => {
    const controls = settingsControls(
      reported(
        { model: "anthropic/opus", thinking: { level: null, levels: ["low", "high"] } },
        { model: false, thinking: false }
      )
    );
    expect(controls).toEqual({
      model: { kind: "text", text: "anthropic/opus" },
      thinking: { kind: "text", text: "model default" },
    });
  });

  test("LV-52 a model with no adjustable thinking says so", () => {
    expect(settingsControls(reported({ model: "a/b", thinking: null }, BOTH)).thinking).toEqual({
      kind: "text",
      text: "no adjustable thinking",
    });
  });

  test("LV-53 the model picker groups by provider in first-seen order, ids with none first, and keeps the current one", () => {
    const controls = settingsControls(
      reported(
        {
          model: "openai/fallback",
          models: ["anthropic/opus", "local", "openai/gpt", "anthropic/sonnet"],
        },
        BOTH
      )
    );
    expect(controls.model).toEqual({
      kind: "picker",
      value: "openai/fallback",
      groups: [
        { label: undefined, values: ["local"] },
        { label: "anthropic", values: ["anthropic/opus", "anthropic/sonnet"] },
        { label: "openai", values: ["openai/gpt", "openai/fallback"] },
      ],
    });
  });

  test("LV-53 the thinking picker offers the levels, with the current one added when missing", () => {
    const controls = settingsControls(
      reported({ thinking: { level: "max", levels: ["low", "high"] } }, BOTH)
    );
    expect(controls.thinking).toEqual({
      kind: "picker",
      value: "max",
      groups: [{ label: undefined, values: ["low", "high", "max"] }],
    });
  });
});

describe("switchRefusalText", () => {
  test("LV-57 a refused switch says why; a stopped one says it may have been sent, with no Retry", () => {
    expect(
      switchRefusalText(
        new ApiError(409, { code: "SESSION_STOPPED", error: "the session is stopped" })
      )
    ).toBe("Could not send: the session is stopped");
    const stopped = switchRefusalText(new SendStoppedError());
    expect(stopped).toContain("the switch");
    expect(stopped).toContain("Picking a model or thinking level again sends a new switch.");
  });
});

/** The stored message Dispatch answers a switch's send with. */
function storedSwitch(body: string) {
  return {
    author: { id: "reader", kind: "user" },
    body,
    broadcast_id: null,
    created_at: "2026-11-28T00:00:00Z",
    deliveries: [],
    id: "switch-1",
    in_reply_to: null,
    issue_key: null,
    reply_block: null,
    target: "session:s-1",
  };
}

/** `useSessionSettings` for session `s-1`, its sends answered by `answer`. */
function mountSettings(answer: (body: { body: string }) => Response) {
  const posted: unknown[] = [];
  answerRequests(
    http.post("/api/v1/agents/s-1/messages", async ({ request }) => {
      const body = (await request.json()) as { body: string };
      posted.push(body);
      return answer(body);
    })
  );
  let settings: ReturnType<typeof useSessionSettings> | undefined;
  function Probe() {
    settings = useSessionSettings({
      agentName: "Planner",
      sessionId: "s-1",
      stored: undefined,
      stream: {
        conversation: { applied: {}, commands: undefined, messages: [], results: {} },
        replays: 1,
        responding: true,
      },
    });
    return null;
  }
  mount(
    <QueryClientProvider client={signedInClient()}>
      <Probe />
    </QueryClientProvider>
  );
  return {
    posted,
    settings: () => {
      if (settings === undefined) throw new Error("the settings are not drawn");
      return settings;
    },
  };
}

/** Within the test's own time limit, so a state that never comes fails on its assertion. */
const SOON = { timeout: 2_000 };

describe("useSessionSettings", () => {
  test("LV-53 a pick sends /model or /effort as a Send for a running session, and holds until it answers", async () => {
    const view = mountSettings(({ body }) => json(storedSwitch(body)));
    await settle(async () => view.settings().pick({ kind: "model", value: "openai/gpt" }));
    await waitFor(() => expect(view.posted).toHaveLength(1), SOON);
    expect(view.posted).toEqual([
      { body: "/model openai/gpt", connected_only: true, delivery: "steer" },
    ]);
    await waitFor(
      () => expect(view.settings().status?.words).toBe("Switching model to openai/gpt…"),
      SOON
    );
    expect(view.settings().pending).toBe(true);
    expect(view.settings().refusal).toBeUndefined();
  });

  test("LV-57 a switch Dispatch refused says why and holds nothing", async () => {
    const view = mountSettings(() =>
      json({ code: "SESSION_STOPPED", error: "the session is stopped" }, 409)
    );
    await settle(async () => view.settings().pick({ kind: "thinking", value: "high" }));
    await waitFor(() => expect(view.settings().refusal).not.toBeUndefined(), SOON);
    expect(view.settings().refusal).toBe("Could not send: the session is stopped");
    expect(view.posted).toEqual([
      { body: "/effort high", connected_only: true, delivery: "steer" },
    ]);
    expect(view.settings().pending).toBe(false);
  });
});

describe("composerPlaceholder", () => {
  test("LV-54 while a switch waits, the box says Send holds for the session's answer", () => {
    expect(composerPlaceholder({ agentName: "Planner", mode: "btw", switching: false })).toBe(
      "Message Planner — delivered as BTW…"
    );
    expect(composerPlaceholder({ agentName: "Planner", mode: "btw", switching: true })).toBe(
      "Waiting for the session to answer the switch…"
    );
  });
});
