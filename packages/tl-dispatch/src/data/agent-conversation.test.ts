import { describe, expect, test } from "bun:test";

import type { Message } from "@/upstream/contract";
import type { AgentConversation } from "@/upstream/logic/agents";

import {
  argumentSummary,
  composerPlaceholder,
  conversationTurns,
  deliveryChoice,
  offeredCommands,
  sessionPlace,
} from "./agent-conversation";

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

describe("argumentSummary", () => {
  test("is the first string argument, on one line and cut to its length", () => {
    expect(argumentSummary('{"count":2,"query":"open\\nasks"}')).toBe("open asks");
    expect(argumentSummary("not json")).toBe("not json");
    expect(argumentSummary(JSON.stringify({ text: "x".repeat(200) })).length).toBe(80);
  });
});

describe("composerPlaceholder", () => {
  const base = { agentName: "Planner", mode: "steer", switching: false, commands: false } as const;

  test("LV-34 the box names the agent, the mode, and the slash where it lists commands", () => {
    expect(composerPlaceholder({ ...base, mode: "btw" })).toBe(
      "Message Planner — delivered as BTW…"
    );
    expect(composerPlaceholder({ ...base, commands: true })).toBe(
      "Message Planner — delivered as Send, / for commands…"
    );
  });

  test("LV-54 while a switch waits, the box says Send holds for the session's answer", () => {
    expect(composerPlaceholder({ ...base, switching: true, commands: true })).toBe(
      "Waiting for the session to answer the switch…"
    );
  });
});

describe("offeredCommands", () => {
  const listed = [{ name: "compact", source: "builtin" }] as const;

  test("LV-47 no command list in BTW, or for a session that sent none", () => {
    expect(offeredCommands(listed, "steer")).toBe(listed);
    expect(offeredCommands(listed, "aside")).toBe(listed);
    expect(offeredCommands(listed, "btw")).toBeUndefined();
    expect(offeredCommands(undefined, "steer")).toBeUndefined();
    expect(offeredCommands([], "steer")).toBeUndefined();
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

  test("LV-11 a listed session with no mode gets Aside alone and a warning that says why", () => {
    const choice = deliveryChoice({ capabilities: ["files"], current: true, picked: null });
    expect(values(choice)).toEqual(["Aside"]);
    expect(choice.warning).toStartWith("This session advertises no delivery mode");
  });

  test("LV-11 no warning for a session that takes a mode, one the list lacks, or an old list", () => {
    expect(deliveryChoice({ capabilities: ["aside"], current: true, picked: null }).warning).toBe(
      undefined
    );
    expect(deliveryChoice({ capabilities: undefined, current: true, picked: null }).warning).toBe(
      undefined
    );
    expect(deliveryChoice({ capabilities: [], current: false, picked: null }).warning).toBe(
      undefined
    );
  });
});

describe("sessionPlace", () => {
  test("LV-59 LV-60 a listed session shows its machine and its working directory", () => {
    expect(sessionPlace({ host: "build-host", dir: "/workspaces/planner" }, true)).toEqual({
      kind: "listed",
      host: "build-host",
      dir: "/workspaces/planner",
    });
  });

  test("LV-61 a session a current list does not hold may have ended; a stale list says nothing", () => {
    expect(sessionPlace(undefined, true)).toEqual({ kind: "unlisted" });
    expect(sessionPlace(undefined, false)).toBeUndefined();
  });
});
