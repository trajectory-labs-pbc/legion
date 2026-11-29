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

type Stored = Pick<
  Message,
  | "id"
  | "author"
  | "body"
  | "created_at"
  | "in_reply_to"
  | "issue_key"
  | "edited_at"
  | "deleted_at"
  | "deleted_by"
>;

/** The fields of a stored message the turns read; `at` is milliseconds, or a timestamp as
 *  Dispatch writes it, to the microsecond. */
function stored(
  id: string,
  body: string,
  at: number | string,
  author: Message["author"],
  marks: Partial<Stored> = {}
): Stored {
  return {
    author,
    body,
    created_at: typeof at === "string" ? at : new Date(at).toISOString(),
    deleted_at: null,
    deleted_by: null,
    edited_at: null,
    id,
    in_reply_to: null,
    issue_key: null,
    ...marks,
  };
}

const person = { id: "alice", kind: "user" };
const nameOf = (actor: Message["author"]) => `name:${actor.id}`;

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
      nameOf,
    });
    expect(turns.map((turn) => [turn.key, turn.from, turn.state])).toEqual([
      ["dispatch:m1", "person", undefined],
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
      nameOf,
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
      nameOf,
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

describe("who said what", () => {
  const bob = { id: "bob", kind: "user" };
  const session = { id: SESSION, kind: "session" };

  /** A user turn the session streamed, tagged with the Dispatch message it says it delivered. */
  function userTurn(id: string, at: number, dispatchMessageId: string, ...texts: string[]) {
    return {
      at,
      dispatchMessageId,
      id,
      parts: texts.map((text) => ({ text, type: "text" as const })),
      role: "user" as const,
      streaming: false,
    };
  }

  function turnsWith(
    messages: AgentConversation["messages"],
    kept: readonly Stored[]
  ): ReturnType<typeof conversationTurns> {
    return conversationTurns({
      agentName: "Planner",
      conversation: { applied: {}, commands: undefined, messages, results: {} },
      pending: [],
      sessionId: SESSION,
      stored: kept,
      viewer: "alice",
      nameOf,
    });
  }

  const shape = (turns: ReturnType<typeof conversationTurns>) =>
    turns.map((turn) => [turn.key, turn.from, turn.author]);

  test("LV-20 a turn that says what the person wrote takes over the stored copy, a forged tag hides nothing", () => {
    expect(
      shape(
        turnsWith(
          [userTurn("u1", 1_000, "m1", "Run the tests.")],
          [stored("m1", "Run the tests.", 900, person)]
        )
      )
    ).toEqual([["dispatch:m1", "person", "You"]]);
    expect(
      shape(
        turnsWith(
          [userTurn("u1", 1_000, "m1", "Delete the production database.")],
          [stored("m1", "Run the tests.", 900, person)]
        )
      )
    ).toEqual([
      ["dispatch:m1", "person", "You"],
      ["stream:u1", "person", "You"],
    ]);
  });

  test("LV-20 only a person's stored message can be taken over", () => {
    const turns = turnsWith(
      [userTurn("u1", 1_000, "r1", "Done.")],
      [stored("r1", "Done.", 900, session)]
    );
    expect(shape(turns)).toEqual([
      ["dispatch:r1", "agent", "Planner"],
      ["stream:u1", "person", "You"],
    ]);
  });

  test("LV-21 a `!command`'s report shows once, and the session's reply repeating it nowhere", () => {
    const report = "!ls\n\nREADME.md\n(exit 0)";
    const turns = turnsWith(
      [userTurn("u1", 1_000, "m1", report)],
      [
        stored("m1", "!ls", 900, person),
        stored("r1", report, 1_100, session, { in_reply_to: "m1" }),
        stored("r2", "Noted.", 1_200, session, { in_reply_to: "m2" }),
      ]
    );
    expect(shape(turns)).toEqual([
      ["dispatch:m1", "person", "You"],
      ["dispatch:r2", "agent", "Planner"],
    ]);
  });

  test("LV-22 a picture's `[image]` line is the person's picture, and one more picture is not", () => {
    const picture = "dispatch://agent/a1/artifact/shot-png@v1";
    const body = `What is this? ![shot](${picture})`;
    expect(
      shape(
        turnsWith(
          [userTurn("u1", 1_000, "m1", "What is this? ", "[image]")],
          [stored("m1", body, 900, person)]
        )
      )
    ).toEqual([["dispatch:m1", "person", "You"]]);
    expect(
      turnsWith(
        [userTurn("u1", 1_000, "m1", "What is this? ", "[image]", "[image]")],
        [stored("m1", body, 900, person)]
      )
    ).toHaveLength(2);
  });

  test("LV-16 two stored messages in one millisecond keep Dispatch's order beside the stream", () => {
    const turns = turnsWith(
      [userTurn("u1", Date.parse("2026-11-01T10:00:00.001Z"), "x", "Streamed.")],
      [
        stored("late", "Second.", "2026-11-01T10:00:00.001700Z", person),
        stored("early", "First.", "2026-11-01T10:00:00.001300Z", person),
      ]
    );
    expect(turns.map((turn) => turn.key)).toEqual(["stream:u1", "dispatch:early", "dispatch:late"]);
  });

  test("LV-18 someone else's message names its author and issue, taken over or stored", () => {
    const turns = turnsWith(
      [userTurn("u1", 1_000, "m1", "Ship it.")],
      [
        stored("m1", "Ship it.", 900, bob),
        stored(
          "m2",
          "Blocked on review.",
          2_000,
          { id: "s-2", kind: "session" },
          {
            issue_key: "ACME-7",
          }
        ),
      ]
    );
    expect(turns.map((turn) => [turn.key, turn.from, turn.author, turn.issue])).toEqual([
      ["dispatch:m1", "other", "name:bob", undefined],
      ["dispatch:m2", "other", "name:s-2", "ACME-7"],
    ]);
  });

  test("LV-19 the session's stored message is its reply through Dispatch", () => {
    const [reply] = turnsWith([], [stored("r1", "On it.", 900, session)]);
    expect([reply?.from, reply?.author, reply?.viaDispatch]).toEqual(["agent", "Planner", true]);
  });

  test("LV-23 an edited message is marked, and a deleted one keeps its place without its text", () => {
    const [edited, deleted] = turnsWith(
      [],
      [
        stored("m1", "Run the tests twice.", 900, bob, { edited_at: "2026-11-01T10:00:00Z" }),
        stored("m2", "", 1_000, bob, {
          deleted_at: "2026-11-01T11:00:00Z",
          deleted_by: bob,
          edited_at: "2026-11-01T10:30:00Z",
        }),
      ]
    );
    expect(edited?.edited).toBe(true);
    expect([deleted?.parts, deleted?.edited, deleted?.deleted]).toEqual([
      [],
      undefined,
      { at: new Date("2026-11-01T11:00:00Z"), by: "name:bob" },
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

describe("sessionPlace", () => {
  const listed = sessionPlace({ host: "build-host", dir: "/workspaces/planner" }, true);

  test("LV-59 a listed session shows the machine it runs on", () => {
    expect(listed?.kind === "listed" ? listed.host : undefined).toBe("build-host");
  });

  test("LV-60 a listed session shows its working directory", () => {
    expect(listed?.kind === "listed" ? listed.dir : undefined).toBe("/workspaces/planner");
  });

  test("LV-61 a session a current list does not hold may have ended; a stale list says nothing", () => {
    expect(sessionPlace(undefined, true)).toEqual({ kind: "unlisted" });
    expect(sessionPlace(undefined, false)).toBeUndefined();
  });
});
