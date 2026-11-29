import { describe, expect, test } from "bun:test";

import type { Message } from "@/upstream/contract";
import type { AgentConversation } from "@/upstream/logic/agents";

import { argumentSummary, conversationTurns, deliveryChoice } from "./agent-conversation";

const SESSION = "s-1";

/** The fields of a stored message the turns read. */
function stored(id: string, body: string, at: number, author: Message["author"]) {
  return { author, body, created_at: new Date(at).toISOString(), id };
}

const person = { id: "alice", kind: "user" };

function conversation(streaming: boolean): AgentConversation {
  return {
    applied: {},
    commands: undefined,
    messages: [
      {
        at: 1_000,
        dispatchMessageId: "m1",
        id: "u1",
        parts: [{ text: "Run the tests.", type: "text" }],
        role: "user",
        streaming: false,
      },
      {
        at: 2_000,
        id: "a1",
        parts: [
          { text: "Running them now.", type: "text" },
          {
            argsText: '{"command":"bun test"}',
            toolCallId: "t1",
            toolName: "bash",
            type: "tool-call",
          },
          { argsText: '{"path":"a.ts"}', toolCallId: "t2", toolName: "read", type: "tool-call" },
        ],
        role: "assistant",
        streaming,
      },
    ],
    results: {
      t1: { at: 2_500, isError: true, output: "1 fail", toolCallId: "t1", toolName: "bash" },
    },
  };
}

describe("conversationTurns", () => {
  test("a stored message the stream took shows once, and a later one waits while the agent works", () => {
    const turns = conversationTurns({
      agentName: "Planner",
      conversation: conversation(true),
      pending: [],
      sessionId: SESSION,
      stored: [
        stored("m1", "Run the tests.", 900, person),
        stored("m2", "Also lint.", 3_000, person),
      ],
      viewer: "alice",
    });
    expect(turns.map((turn) => [turn.key, turn.from, turn.state])).toEqual([
      ["stream:u1", "person", undefined],
      ["stream:a1", "agent", undefined],
      ["dispatch:m2", "person", "queued"],
    ]);
    const tools = turns[1]?.parts.filter((part) => part.kind === "tool");
    expect(
      tools?.map((part) => (part.kind === "tool" ? [part.name, part.state, part.summary] : []))
    ).toEqual([
      ["bash", "failed", "bun test"],
      ["read", "running", "a.ts"],
    ]);
  });

  test("once the agent's turn ends, a later message is no longer queued and an unanswered call is done", () => {
    const turns = conversationTurns({
      agentName: "Planner",
      conversation: conversation(false),
      pending: [],
      sessionId: SESSION,
      stored: [stored("m2", "Also lint.", 3_000, person)],
      viewer: "alice",
    });
    expect(turns.at(-1)?.state).toBeUndefined();
    const read = turns[1]?.parts.at(-1);
    expect(read?.kind === "tool" ? read.state : undefined).toBe("done");
  });
});

describe("a turn's reasoning", () => {
  /** An assistant turn that reasons, calls a tool, and reasons again, still streaming or done. */
  function reasoning(streaming: boolean): AgentConversation {
    return {
      applied: {},
      commands: undefined,
      messages: [
        {
          at: 1_000,
          id: "a1",
          parts: [
            { text: "The build is slow.", type: "reasoning" },
            { argsText: "{}", toolCallId: "t1", toolName: "status", type: "tool-call" },
            { text: "Image optimization reruns.", type: "reasoning" },
          ],
          role: "assistant",
          streaming,
        },
      ],
      results: {},
    };
  }
  const turnsOf = (streaming: boolean) =>
    conversationTurns({
      agentName: "Planner",
      conversation: reasoning(streaming),
      pending: [],
      sessionId: SESSION,
      stored: [],
      viewer: "alice",
    });

  test("LV-27 is kept as a step of the turn, in order, and only its last part is still thinking", () => {
    const parts = turnsOf(true)[0]?.parts ?? [];
    expect(
      parts.map((part) =>
        part.kind === "reasoning" ? [part.kind, part.text, part.thinking] : [part.kind]
      )
    ).toEqual([
      ["reasoning", "The build is slow.", false],
      ["tool"],
      ["reasoning", "Image optimization reruns.", true],
    ]);
  });

  test("LV-27 once the turn ends, none of it is thinking", () => {
    const parts = turnsOf(false)[0]?.parts ?? [];
    expect(parts.flatMap((part) => (part.kind === "reasoning" ? [part.thinking] : []))).toEqual([
      false,
      false,
    ]);
  });
});

describe("argumentSummary", () => {
  test("is the first string argument, on one line and cut to its length", () => {
    expect(argumentSummary('{"count":2,"query":"open\\nasks"}')).toBe("open asks");
    expect(argumentSummary("not json")).toBe("not json");
    expect(argumentSummary(JSON.stringify({ text: "x".repeat(200) })).length).toBe(80);
  });
});

describe("deliveryChoice", () => {
  const values = (choice: ReturnType<typeof deliveryChoice>) =>
    choice.modes.map((option) => option.label);

  test("LV-36 offers the modes the session lists, in Send, Aside, BTW order, the first picked", () => {
    const choice = deliveryChoice({ capabilities: ["btw", "steer"], current: true, picked: null });
    expect(values(choice)).toEqual(["Send", "BTW"]);
    expect(choice.mode).toBe("steer");
  });

  test("LV-36 offers every mode while the session list is not current, rather than an old list's", () => {
    const choice = deliveryChoice({ capabilities: ["btw"], current: false, picked: null });
    expect(values(choice)).toEqual(["Send", "Aside", "BTW"]);
  });

  test("LV-36 a session a current list does not hold gets Aside alone", () => {
    const choice = deliveryChoice({ capabilities: undefined, current: true, picked: null });
    expect(values(choice)).toEqual(["Aside"]);
  });

  test("LV-36 a pick holds while the session offers it, and falls back when it stops", () => {
    expect(
      deliveryChoice({ capabilities: ["steer", "btw"], current: true, picked: "btw" }).mode
    ).toBe("btw");
    expect(
      deliveryChoice({ capabilities: ["steer", "aside"], current: true, picked: "btw" }).mode
    ).toBe("steer");
  });

  test("LV-11 a listed session with no mode gets Aside alone and a line that says why", () => {
    const choice = deliveryChoice({ capabilities: ["files"], current: true, picked: null });
    expect(values(choice)).toEqual(["Aside"]);
    expect(choice.noDelivery).toStartWith("This session advertises no delivery mode");
  });

  test("LV-11 no such line for a session that takes a mode, one the list lacks, or an old list", () => {
    expect(
      deliveryChoice({ capabilities: ["aside"], current: true, picked: null }).noDelivery
    ).toBe(undefined);
    expect(
      deliveryChoice({ capabilities: undefined, current: true, picked: null }).noDelivery
    ).toBe(undefined);
    expect(deliveryChoice({ capabilities: [], current: false, picked: null }).noDelivery).toBe(
      undefined
    );
  });
});
