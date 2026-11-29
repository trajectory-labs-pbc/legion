import { describe, expect, test } from "bun:test";

import { ApiError, NetworkError } from "@/upstream/api";
import { type HeldSend, KEYED_SEND_LATE_TEXT } from "@/upstream/logic/agents";
import { SendStoppedError } from "@/upstream/writes";

import { conversationTurns } from "./agent-conversation";
import { heldSendLine } from "./held-send";

const request: HeldSend["request"] = {
  anchor: undefined,
  ask: { multiple: false, options: [], urgency: "med" },
  draft: { body: "Status please", replacement: "" },
  edit: undefined,
  kind: "comment",
  owner: { kind: "session", sessionId: "s-1" },
  plainDelivery: "steer",
  replyTo: null,
  sendKey: "send-1",
};

const base = {
  id: 1,
  mutationKey: ["agent-live", "s-1", "1"],
  request,
  draft: { ask: request.ask, draft: request.draft },
  pressedAt: 0,
  signingOutElsewhere: false,
};

function refused(refusal: Error): HeldSend {
  return { ...base, status: "refused", refusal };
}

describe("heldSendLine", () => {
  test("LV-39 a send Dispatch refused says why, with Retry and Discard", () => {
    const line = heldSendLine(
      refused(new ApiError(400, { code: "COMMENT_INPUT", error: "the body is empty" }))
    );
    expect(line).toEqual({
      text: "Could not send: the body is empty",
      failed: true,
      retry: true,
      discard: true,
      stop: undefined,
    });
  });

  test("LV-39 a send that could not reach Dispatch says so; a stopped one says it may land", () => {
    expect(heldSendLine(refused(new NetworkError("/messages", undefined))).text).toBe(
      "Could not send: could not reach the session"
    );
    const stopped = new SendStoppedError();
    expect(heldSendLine(refused(stopped)).text).toBe(stopped.message);
  });

  test("LV-40 a late send offers Stop trying, which reads Stopping once pressed", () => {
    const late = heldSendLine({ ...base, status: "late", stopping: false });
    expect(late.text).toBe(KEYED_SEND_LATE_TEXT);
    expect(late.stop).toBe("stop");
    expect(late.discard).toBe(false);
    expect(heldSendLine({ ...base, status: "late", stopping: true }).stop).toBe("stopping");
  });

  test("LV-41 a waiting send offers Discard", () => {
    expect(heldSendLine({ ...base, status: "waiting" })).toEqual({
      text: "Waiting to send",
      failed: false,
      retry: false,
      discard: true,
      stop: undefined,
    });
  });

  test("LV-41 a send held by a sign-out in another tab says so, with Discard only while it waits", () => {
    const waiting = heldSendLine({ ...base, signingOutElsewhere: true, status: "waiting" });
    expect(waiting.text).toBe("Waiting for a sign-out in another tab");
    expect(waiting.discard).toBe(true);
    const sending = heldSendLine({ ...base, signingOutElsewhere: true, status: "sending" });
    expect(sending.text).toBe("Waiting for a sign-out in another tab");
    expect(sending.discard).toBe(false);
  });

  test("LV-39 a message not yet made is its own turn, which carries the send its controls act on", () => {
    const held = refused(new ApiError(400, { code: "COMMENT_INPUT", error: "the body is empty" }));
    const turns = conversationTurns({
      agentName: "Planner",
      nameOf: (actor) => actor.id,
      conversation: { applied: {}, commands: undefined, messages: [], results: {} },
      pending: [held],
      sessionId: "s-1",
      stored: [],
      viewer: "alice",
    });
    expect(turns.map((turn) => [turn.from, turn.state, turn.held])).toEqual([
      ["person", "not-sent", held],
    ]);
  });

  test("LV-38 a send going out reads Sending…, with no control", () => {
    expect(heldSendLine({ ...base, status: "sending" })).toEqual({
      text: "Sending…",
      failed: false,
      retry: false,
      discard: false,
      stop: undefined,
    });
  });
});
