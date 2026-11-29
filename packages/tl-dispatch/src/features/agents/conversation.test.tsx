import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { formatInstant } from "@legion/ui/lib/format";
import type { QueryClient } from "@tanstack/react-query";
import { screen, waitFor as waitForExpectation, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http } from "msw";
import { useRef } from "react";
import {
  AGENT_LIST_REFILLING,
  LEFT_LIST_TEXT,
  LEFT_LIST_WORDS,
  NOT_ANSWERING_EMPTY_TEXT,
  NOT_ANSWERING_NOTICE,
  NOTHING_YET_DESCRIPTION,
} from "@/data/agent-presence";
import { REFERENCE_HINT } from "@/data/reference-picker";
import * as conversationParts from "@/parts/conversation";
import { HELP_LABEL } from "@/parts/conversation";
import { useNotices } from "@/stores/notices";
import type { Agent } from "@/upstream/contract";
import { appKeymap } from "@/upstream/keys";
import { KeymapProvider } from "@/upstream/shell";
import { renderApp, Sidebar } from "../../../tests/app";
import { press } from "../../../tests/keymap";
import { answerReads, holdReads, json, waitFor } from "../../../tests/network";
import { settle, sleep, tooltipOf } from "../../../tests/react";
import {
  installTranscriptGeometry,
  TURN_HEIGHT,
  turnAtTop,
  VIEWPORT_HEIGHT,
  viewport,
} from "../../../tests/transcript-geometry";
import {
  answerRequests,
  installFakeLiveSockets,
  nextFrame,
  quietConsoleError,
  UpstreamAgentName,
  useFootInset,
} from "../../../tests/upstream";
import { signedInClient } from "../../../tests/writes";
import { MACHINE_LABEL } from "./composer-tools";
import { AgentConversation } from "./conversation";

const SESSION = "planner-session";
const AGENT: Agent = {
  capabilities: ["aside"],
  dir: `/workspaces/${SESSION}`,
  host: "build-host",
  last_activity: new Date().toISOString(),
  last_seen: Date.now(),
  machine_id: "build-host",
  open_asks: 0,
  roles: [],
  session_id: SESSION,
  state: "running",
  title: "Planner",
};

let sockets: ReturnType<typeof installFakeLiveSockets>;
/** What the live session list's next read answers. */
let agentsAnswer: () => Response = () => json([AGENT]);
/** What the read of the messages Dispatch keeps answers, given what the test keeps. */
let storedAnswer: (stored: readonly unknown[]) => Response = (stored) => json(stored);
/** The reader's own state of each session, as its read answers it; a pin written changes it. */
let agentStates: Record<string, { pinned_at?: string; unread_replies: number }> = {};
let copied: string[] = [];
const clipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
const mounted: { unmount(): void }[] = [];

beforeEach(() => {
  sockets = installFakeLiveSockets();
  agentsAnswer = () => json([AGENT]);
  storedAnswer = (stored) => json(stored);
  agentStates = {};
  copied = [];
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: (text: string) => {
        copied.push(text);
        return Promise.resolve();
      },
    },
  });
});

afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  sockets.restore();
  if (clipboard === undefined) Reflect.deleteProperty(navigator, "clipboard");
  else Object.defineProperty(navigator, "clipboard", clipboard);
});

/** The conversation with the planner, drawn as the shell draws it, `front` or behind the page.
 *  Dispatch keeps the `stored` messages for it, and its stream has not answered yet. With `keys`,
 *  the window's keys reach the key engine, as the signed-in shell binds them. */
async function draw(
  front: boolean,
  stored: readonly unknown[] = [],
  keys = false
): Promise<QueryClient> {
  answerReads(["/api/v1/agents"], () => agentsAnswer());
  answerReads([`/api/v1/agents/${SESSION}/messages`], () => storedAnswer(stored));
  answerReads(["/api/v1/inbox", "/api/v1/me/replies"], () => json([]));
  answerReads(["/api/v1/me/agents/state"], () => json(agentStates));
  const client = signedInClient();
  const view = <AgentConversation front={front} sessionId={SESSION} />;
  mounted.push(
    renderApp(keys ? <KeymapProvider>{view}</KeymapProvider> : view, {
      client,
      path: `/agents/${SESSION}/live`,
    })
  );
  await screen.findByRole("heading", { name: "Planner" });
  await waitFor(() => client.isFetching() === 0);
  return client;
}

/** The live session list's next read answers `answer`. */
async function nextRegistryRead(client: QueryClient, answer: () => Response): Promise<void> {
  agentsAnswer = answer;
  await settle(async () => {
    await client.refetchQueries({ exact: true, queryKey: ["agents"] });
  });
}

/** The relay says whether the session answers it. */
function responder(responding: boolean): void {
  const socket = sockets.latest();
  settle(() => {
    const { sub } = socket.subscribed("agent");
    socket.receive({ type: "agent", sub, event: "responder", data: { v: 1, responding } });
  });
}

/** The header's dot, as a screen reader names it: whether the session runs, then the connection. */
/** The bar's word on the connection, or null while it says nothing; and its tooltip. */
const presence = () => screen.queryByTestId("agent-presence")?.textContent ?? null;
const presenceTip = async () => (await tooltipOf(screen.getByTestId("agent-presence"))).text;

/** The session answers with its replay: these frames, in order. */
function replay(frames: readonly unknown[]): void {
  const socket = sockets.latest();
  settle(() => {
    socket.open();
    const { sub } = socket.subscribed("agent");
    socket.receive({ type: "agent", sub, event: "replay", data: { frames } });
  });
}

/** A message Dispatch keeps for the session, as its read answers it, with no replies. */
function storedRead(
  id: string,
  author: { kind: string; id: string },
  body: string,
  at: number,
  marks: Record<string, unknown> = {}
) {
  return {
    message: {
      author,
      body,
      broadcast_id: null,
      created_at: new Date(at).toISOString(),
      deleted_at: null,
      deleted_by: null,
      deliveries: null,
      edited_at: null,
      id,
      in_reply_to: null,
      issue_key: null,
      reply_block: null,
      target: SESSION,
      ...marks,
    },
    replies: [],
  };
}

const bob = { kind: "user", id: "bob" };
const planner = { kind: "session", id: SESSION };

/** A frame carrying one message of the session's own. */
function messageFrame(seq: number, message: Record<string, unknown>) {
  return { v: 1, kind: "message", seq, message };
}

describe("AgentConversation", () => {
  test("while its stream connects with no turns, it shows still turns, not Nothing yet", async () => {
    await draw(true);
    expect(
      screen.getByRole("status", { name: "Loading the conversation with Planner" })
    ).toBeDefined();
    expect(screen.queryByText("Nothing yet")).toBeNull();
    // Once the session answers with no turns, the conversation is empty, and says so.
    replay([]);
    expect(screen.getByText("Nothing yet")).toBeDefined();
    expect(
      screen.queryByRole("status", { name: "Loading the conversation with Planner" })
    ).toBeNull();
  });

  test("behind the page it draws no copy buttons, and $mod+. does not copy its ID", async () => {
    await draw(false);
    expect(screen.queryByRole("button", { name: "Copy ID" })).toBeNull();
    press(appKeymap, ".", { ctrlKey: true });
    await settle(() => Promise.resolve());
    expect(copied).toEqual([]);
  });

  test("in front it draws the copy buttons, and $mod+. copies its ID", async () => {
    await draw(true);
    expect(screen.getByRole("button", { name: "Copy ID" })).toBeDefined();
    press(appKeymap, ".", { ctrlKey: true });
    await settle(() => Promise.resolve());
    expect(copied).toEqual([SESSION]);
  });

  test("LV-27 a turn's reasoning is drawn, and its steps share one trace", async () => {
    await draw(true);
    replay([
      messageFrame(1, {
        id: "a1",
        role: "assistant",
        at: Date.now(),
        streaming: false,
        parts: [
          { type: "reasoning", text: "The cache key holds the commit." },
          { type: "tool-call", toolCallId: "t1", toolName: "status", argsText: "{}" },
          { type: "text", text: "Key the cache on the lockfile." },
        ],
      }),
    ]);
    const thought = screen.getByRole("button", { name: "Thought" });
    const tool = screen.getByRole("button", { name: /status/ });
    const trace = thought.closest('[data-slot="trace"]');
    expect(trace).not.toBeNull();
    expect(trace?.contains(tool)).toBe(true);
    await userEvent.click(thought);
    expect(await screen.findByText("The cache key holds the commit.")).toBeDefined();
  });

  test("LV-28 a trace that ends its turn gives back its row's room under the words, so the next turn is 24 px under them", async () => {
    await draw(true);
    replay([
      messageFrame(1, {
        id: "a1",
        role: "assistant",
        at: Date.now(),
        streaming: false,
        parts: [{ type: "tool-call", toolCallId: "t1", toolName: "status", argsText: "{}" }],
      }),
    ]);
    const trace = screen.getByRole("button", { name: /status/ }).closest('[data-slot="trace"]');
    expect(trace?.className.split(" ")).toContain("last:-mb-1.5");
  });

  test("LV-24 the model that wrote an agent's turn shows on its line, and a turn with none shows none", async () => {
    await draw(true);
    replay([
      messageFrame(1, {
        id: "a1",
        role: "assistant",
        at: Date.now() - 2_000,
        streaming: false,
        model: "anthropic/claude-opus-5",
        parts: [{ type: "text", text: "First." }],
      }),
      messageFrame(2, {
        id: "a2",
        role: "assistant",
        at: Date.now() - 1_000,
        streaming: false,
        parts: [{ type: "text", text: "Second." }],
      }),
    ]);
    const models = screen.getAllByTestId("agent-message-model");
    expect(models.map((model) => model.textContent)).toEqual(["anthropic/claude-opus-5"]);
    const first = await screen.findByText("First.");
    expect(first.closest("article")?.contains(models[0] ?? null)).toBe(true);
  });

  test("LV-25 a turn still streaming says Writing… on its line, and stops once it settles", async () => {
    await draw(true);
    const turn = (streaming: boolean) =>
      messageFrame(1, {
        id: "a1",
        role: "assistant",
        at: Date.now(),
        streaming,
        parts: [{ type: "text", text: "Looking." }],
      });
    replay([turn(true)]);
    expect(screen.getByTestId("agent-message-writing").textContent).toBe("Writing…");
    replay([turn(false)]);
    expect(screen.queryByTestId("agent-message-writing")).toBeNull();
  });

  test("LV-26 a single newline in a turn's text is a line break", async () => {
    await draw(true);
    replay([
      messageFrame(1, {
        id: "a1",
        role: "assistant",
        at: Date.now(),
        streaming: false,
        parts: [{ type: "text", text: "First, check the config.\nThen, verify the credentials." }],
      }),
    ]);
    const paragraph = (await screen.findByText(/First, check the config\./)).closest("p");
    expect(paragraph?.textContent).toContain("Then, verify the credentials.");
    expect(paragraph?.querySelector("br")).not.toBeNull();
  });

  test("LV-26 a streamed turn's text is read once per frame, not once per delta", async () => {
    await draw(true);
    const growing = (seq: number, text: string) =>
      messageFrame(seq, {
        id: "a1",
        role: "assistant",
        at: Date.now(),
        streaming: true,
        parts: [{ type: "text", text }],
      });
    replay([growing(1, "One.")]);
    // The first Markdown a test file draws waits for its parser.
    expect(await screen.findByText("One.")).toBeDefined();
    const socket = sockets.latest();
    settle(() => {
      const { sub } = socket.subscribed("agent");
      socket.receive({ type: "agent", sub, event: "frame", data: growing(2, "One. Two.") });
      socket.receive({ type: "agent", sub, event: "frame", data: growing(3, "One. Two. Three.") });
    });
    // No frame has been painted since the deltas came: the turn still reads as it did.
    expect(screen.getByText("One.")).toBeDefined();
    await settle(nextFrame);
    expect(await screen.findByText("One. Two. Three.")).toBeDefined();
  });

  test("LV-18 someone else's message is unboxed text under their face, name and issue chip", async () => {
    const at = Date.now() - 60_000;
    answerReads(["/api/v1/issues/ACME-7"], () =>
      json({ key: "ACME-7", status: "in_progress", title: "Fix the flaky suite" })
    );
    await draw(true, [
      storedRead("m1", bob, "Ship it once review passes.", at, { issue_key: "ACME-7" }),
      storedRead("m2", { kind: "user", id: "reader" }, "Hold until Monday.", at + 1_000),
    ]);
    const theirs = (await screen.findByText("Ship it once review passes.")).closest(
      "article"
    ) as HTMLElement;
    expect(theirs.getAttribute("data-from")).toBe("other");
    const line = theirs.querySelector("header") as HTMLElement;
    expect(line.textContent).toContain("bob");
    // A person's face is their initial; only the reader's own turn is a box.
    expect(line.querySelector("[data-slot=avatar]")?.textContent).toBe("B");
    for (const part of [theirs, line.nextElementSibling]) {
      expect(part?.className).not.toMatch(/\b(border|bg-muted)\b/);
    }
    // The issue is a chip, as Linear's: its status glyph, its key and its title, a link to it.
    const chip = await waitForExpectation(() =>
      within(line).getByRole("link", { name: /ACME-7.*Fix the flaky suite/ })
    );
    expect(chip.getAttribute("data-ref")).toBe("issue");
    expect(within(chip).getByRole("img", { name: "Status: In progress" })).toBeDefined();
    expect(chip.className).toContain("border");
    const mine = (await screen.findByText("Hold until Monday.")).closest("article");
    expect(mine?.getAttribute("data-from")).toBe("person");
    expect(mine?.querySelector(".bg-muted")).not.toBeNull();
  });

  test("LV-19 the session's reply through Dispatch is its turn, its line saying via Dispatch", async () => {
    const at = Date.now() - 60_000;
    await draw(true, [storedRead("r1", planner, "Merged.", at)]);
    const reply = (await screen.findByText("Merged.")).closest("article") as HTMLElement;
    expect(reply.getAttribute("data-from")).toBe("agent");
    const line = reply.querySelector("header") as HTMLElement;
    expect(line.querySelector('[data-testid="agent-dispatch-reply"]')?.textContent).toBe(
      "via Dispatch"
    );
    // The page's own agent: no face and no name on its turn, the time in the line's tooltip, and
    // no box.
    expect(reply.querySelector("[data-slot=avatar]")).toBeNull();
    expect(line.textContent).toBe("via Dispatch");
    expect((await tooltipOf(line)).text).toBe(formatInstant(new Date(at)));
    expect(reply.querySelector(".border")).toBeNull();
  });

  test("LV-19 the agent's turn with nothing more to say has no line, and its time is for a screen reader", async () => {
    await draw(true);
    replay([
      messageFrame(1, {
        id: "a1",
        role: "assistant",
        at: Date.now() - 1_000,
        streaming: false,
        parts: [{ type: "text", text: "Key the cache on the lockfile." }],
      }),
    ]);
    // Markdown draws off the main thread, so the words land a moment later.
    const turn = (await screen.findByText("Key the cache on the lockfile.")).closest("article");
    expect(turn?.getAttribute("data-from")).toBe("agent");
    expect(turn?.querySelector("header")).toBeNull();
    expect(turn?.querySelector("time")?.classList.contains("sr-only")).toBe(true);
  });

  test("LV-17 the reader's own message is a bubble at the right, its time a tooltip, no line under it", async () => {
    const at = Date.now() - 60_000;
    await draw(true, [storedRead("m1", { kind: "user", id: "reader" }, "Hold until Monday.", at)]);
    const mine = (await screen.findByText("Hold until Monday.")).closest("article");
    expect(mine?.getAttribute("data-from")).toBe("person");
    expect(mine?.className).toContain("items-end");
    expect(mine?.querySelector("footer")).toBeNull();
    const bubble = mine?.querySelector(".bg-muted") as HTMLElement;
    // A speech bubble: the composer's 12 px corner, and a short line's height.
    expect(bubble.className.split(" ")).toEqual(
      expect.arrayContaining(["rounded-xl", "px-4", "py-2"])
    );
    // A screen reader still reads the time, in the bubble; a pointer finds it in the tooltip.
    expect(bubble.querySelector("time")?.classList.contains("sr-only")).toBe(true);
    expect((await tooltipOf(bubble)).text).toBe(formatInstant(new Date(at)));
  });

  test("LV-26 a turn's text and the reader's bubble are the body size, its line a caption", async () => {
    const at = Date.now() - 60_000;
    await draw(true, [
      storedRead("m1", { kind: "user", id: "reader" }, "Status?", at),
      storedRead("r1", planner, "Merged.", at + 1_000),
      storedRead("m2", bob, "Ship it.", at + 2_000),
    ]);
    const reply = (await screen.findByText("Merged.")).closest("article") as HTMLElement;
    const body = reply.querySelector(":scope > div");
    const bubble = (await screen.findByText("Status?"))
      .closest("article")
      ?.querySelector(".bg-muted");
    for (const text of [body, bubble]) {
      expect(text?.className.split(" ")).toContain("text-sm");
    }
    const theirs = (await screen.findByText("Ship it.")).closest("article");
    expect(theirs?.querySelector("header [data-slot=time]")?.className.split(" ")).toContain(
      "text-xs"
    );
  });

  test("on a phone the turns keep the composer's inset: the scrollbar's room on both edges is from 768 px", async () => {
    await draw(true);
    const classes = viewport().className.split(" ");
    expect(classes).toContain("md:scrollbar-gutter-both");
    expect(classes).not.toContain("scrollbar-gutter-both");
  });

  test("an agent's turn has a quiet Copy under it, which copies its text and says so", async () => {
    useNotices.setState({ current: undefined });
    await draw(true, [
      storedRead("m1", { kind: "user", id: "reader" }, "Status?", Date.now() - 2_000),
      storedRead("r1", planner, "Merged.", Date.now() - 1_000),
    ]);
    const reply = (await screen.findByText("Merged.")).closest("article") as HTMLElement;
    const row = reply.querySelector("[data-slot=turn-actions]");
    // In the gap under the turn, taking no room, and hidden until the pointer or the focus is on
    // the turn.
    expect(reply.className.split(" ")).toContain("relative");
    expect(row?.className.split(" ")).toEqual(
      expect.arrayContaining([
        "absolute",
        "top-full",
        "pointer-events-none",
        "opacity-0",
        "group-hover/turn:opacity-100",
        "group-focus-within/turn:opacity-100",
      ])
    );
    await userEvent.click(within(reply).getByRole("button", { name: "Copy message" }));
    expect(copied).toEqual(["Merged."]);
    expect(useNotices.getState().current).toMatchObject({ text: "Copied message" });
    // The reader's own bubble has none.
    const mine = (await screen.findByText("Status?")).closest("article") as HTMLElement;
    expect(within(mine).queryByRole("button", { name: "Copy message" })).toBeNull();
  });

  test("LV-21 a `!command`'s report shows once, the session's repeat of it nowhere", async () => {
    const at = Date.now() - 60_000;
    const report = "!ls\n\nREADME.md";
    await draw(true, [
      storedRead("m1", { kind: "user", id: "reader" }, "!ls", at),
      storedRead("r1", planner, report, at + 2_000, { in_reply_to: "m1" }),
    ]);
    replay([
      messageFrame(1, {
        id: "u1",
        role: "user",
        at: at + 1_000,
        streaming: false,
        dispatchMessageId: "m1",
        parts: [{ type: "text", text: report }],
      }),
    ]);
    expect(screen.queryByTestId("agent-dispatch-reply")).toBeNull();
    expect(await screen.findAllByText("README.md")).toHaveLength(1);
  });

  test("LV-23 an edited message says so, and a deleted one is a line naming who deleted it", async () => {
    const at = Date.now() - 60_000;
    await draw(true, [
      storedRead("m1", bob, "Run the suite twice.", at, {
        edited_at: new Date(at + 500).toISOString(),
      }),
      storedRead("m2", bob, "", at + 1_000, {
        deleted_at: new Date(at + 2_000).toISOString(),
        deleted_by: bob,
      }),
    ]);
    const edited = (await screen.findByText("Run the suite twice.")).closest("article");
    expect(edited?.querySelector("header")?.textContent).toContain("edited");
    const deleted = screen.getByTestId("agent-message-deleted");
    expect(deleted.textContent).toStartWith("Deleted by bob · ");
    expect(deleted.closest("article")?.getAttribute("data-from")).toBe("other");
  });

  test("LV-4 the header says nothing of a live connection, and a muted word otherwise, no dot", async () => {
    await draw(true);
    expect(presence()).toBe("Connecting…");
    const mark = screen.getByTestId("agent-presence");
    expect(mark.closest("[data-slot=record-header]")).not.toBeNull();
    expect(mark.className.split(" ")).toContain("text-muted-foreground");
    expect(mark.querySelector(".rounded-full")).toBeNull();
    expect(await presenceTip()).toBe(
      "Running. Connection to the session's conversation: Connecting to the session"
    );
    replay([]);
    expect(presence()).toBeNull();
  });

  test("LV-5 a listed session the list next leaves out reads not in the session list until listed again", async () => {
    const client = await draw(true);
    replay([]);
    await nextRegistryRead(client, () => json([]));
    expect(presence()).toBe("Offline");
    expect(await presenceTip()).toBe(`Not running. ${LEFT_LIST_WORDS}`);
    expect(screen.getByTestId("agent-thread-empty").textContent).toBe(LEFT_LIST_TEXT);
    await nextRegistryRead(client, () => json([AGENT]));
    expect(presence()).toBeNull();
  });

  test("LV-6 a session the list holds as unresponsive says when it was last seen, never beside Live", async () => {
    const client = await draw(true);
    replay([]);
    await nextRegistryRead(client, () =>
      json([{ ...AGENT, state: "unresponsive", last_seen: Date.now() - 120_000 }])
    );
    expect(screen.getByTestId("agent-unresponsive").textContent).toStartWith("Last seen ");
    // The glyph before the name is the cross, and no connection word stands beside it.
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByRole("img", { name: "Unresponsive" })).toBeDefined();
    expect(presence()).toBeNull();
  });

  test("LV-7 a failed read of the list says so, and leaves the list's last word standing", async () => {
    const client = await draw(true);
    replay([]);
    await nextRegistryRead(client, () =>
      json([{ ...AGENT, state: "unresponsive", last_seen: Date.now() }])
    );
    await nextRegistryRead(client, () =>
      json({ code: "ENVOY_REFILLING", error: AGENT_LIST_REFILLING }, 503)
    );
    expect(screen.getByTestId("agent-list-refilling").textContent).toBe(AGENT_LIST_REFILLING);
    expect(screen.getByTestId("agent-unresponsive")).toBeDefined();
    // The bar adds no word of its own: the line above the turns says the list is refilling.
    expect(presence()).toBeNull();
    await nextRegistryRead(client, () => json({ code: "ENVOY_UNAVAILABLE", error: "down" }, 503));
    expect(screen.getByTestId("agent-list-unreachable").getAttribute("role")).toBe("alert");
    // Facts about the session are lines above the turns; the bar keeps the record's actions.
    for (const id of ["agent-list-unreachable", "agent-unresponsive"]) {
      expect(screen.getByTestId(id).closest("[data-slot=record-header]")).toBeNull();
    }
  });

  test("LV-9 a failed read of the messages Dispatch keeps is announced, and its Retry reads them again", async () => {
    storedAnswer = () => json({ code: "INTERNAL", error: "internal server error" }, 500);
    await draw(true);
    const [failure] = screen.getAllByRole("alert");
    expect(failure?.textContent).toStartWith("Could not load your messages with this session.");
    if (failure === undefined) throw new Error("no read failure drawn");
    storedAnswer = (stored) => json(stored);
    await userEvent.click(within(failure).getByRole("button", { name: "Retry" }));
    await waitForExpectation(() =>
      expect(screen.queryByText("Could not load your messages with this session.")).toBeNull()
    );
  });

  test("LV-10 a refused stream says this Dispatch cannot reach the conversation", async () => {
    await draw(true);
    const socket = sockets.latest();
    // The refused view was the socket's one subscription, so it closes a microtask later.
    await settle(async () => {
      socket.open();
      const { sub } = socket.subscribed("agent");
      socket.receive({ type: "error", sub, code: "AGENT_RELAY_UNAVAILABLE", message: "no relay" });
    });
    const refusal = screen.getByTestId("agent-stream-unavailable");
    expect(refusal.textContent).toBe("This Dispatch cannot reach the session's conversation.");
    expect(refusal.getAttribute("role")).toBe("alert");
  });

  test("LV-12 the empty slot says why it is empty: not answering, the list's word, or nothing yet", async () => {
    const client = await draw(true);
    replay([]);
    expect(screen.getByTestId("agent-thread-empty").textContent).toBe(NOTHING_YET_DESCRIPTION);
    responder(false);
    expect(screen.getByTestId("agent-thread-empty").textContent).toBe(NOT_ANSWERING_EMPTY_TEXT);
    await nextRegistryRead(client, () => json([]));
    expect(screen.getByTestId("agent-thread-empty").textContent).toBe(
      `${NOT_ANSWERING_EMPTY_TEXT} ${LEFT_LIST_TEXT}`
    );
    expect(screen.queryByTestId("agent-silence-line")).toBeNull();
  });

  test("LV-13 above the turns a line says the session is silent, and stays through a reconnect", async () => {
    await draw(true, [storedRead("m1", { kind: "user", id: "reader" }, "Status?", Date.now())]);
    replay([]);
    expect(screen.queryByTestId("agent-silence-line")).toBeNull();
    responder(false);
    expect(screen.getByTestId("agent-silence-line").textContent).toBe(NOT_ANSWERING_NOTICE);
    const first = sockets.latest();
    settle(() => first.restart());
    expect(presence()).toBe("Reconnecting…");
    expect(screen.getByTestId("agent-silence-line").textContent).toBe(NOT_ANSWERING_NOTICE);
  });

  test("LV-13 a session that is not answering says so once: one line above the turns, a mark in the bar", async () => {
    await draw(true, [storedRead("m1", { kind: "user", id: "reader" }, "Status?", Date.now())]);
    replay([]);
    responder(false);
    expect(presence()).toBe("Offline");
    expect(screen.getAllByText(NOT_ANSWERING_NOTICE)).toHaveLength(1);
    expect(screen.queryByText(/Not answering/)).toBeNull();
    const header = document.querySelector("[data-slot=record-header]");
    expect(header?.textContent).not.toContain("answering");
  });

  test("LV-13 the silence line is a quiet footnote a screen reader hears: muted caption, no box", async () => {
    await draw(true, [storedRead("m1", { kind: "user", id: "reader" }, "Status?", Date.now())]);
    replay([]);
    responder(false);
    const line = screen.getByTestId("agent-silence");
    expect(line.getAttribute("role")).toBe("status");
    expect(line.textContent).toBe(NOT_ANSWERING_NOTICE);
    expect(line.closest("[data-slot^=alert]")).toBeNull();
    expect(line.className.split(" ")).toEqual(
      expect.arrayContaining(["text-xs", "text-muted-foreground"])
    );
    expect(line.className).not.toMatch(/\bfont-(medium|semibold|bold)\b/);
  });

  test("LV-62 the header shows how full the context window is, and drops it when the session clears it", async () => {
    await draw(true);
    replay([{ v: 1, kind: "context", seq: 1, tokens: 68_000, contextWindow: 200_000 }]);
    expect(screen.getByTestId("session-context-ring").getAttribute("aria-label")).toBe(
      "Context window, 34 percent used"
    );
    replay([
      { v: 1, kind: "context", seq: 1, tokens: 68_000, contextWindow: 200_000 },
      { v: 1, kind: "context-cleared", seq: 2 },
    ]);
    expect(screen.queryByTestId("session-context-ring")).toBeNull();
  });

  test("LV-1 the bar leads back to Agents and names the agent, and the turns start at the top", async () => {
    await draw(true);
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByRole("link", { name: "Agents" })).toBeDefined();
    // The separator is a drawn chevron, so the words run together, with the connection's word
    // while it connects.
    expect(crumbs.textContent).toBe("AgentsPlannerConnecting…");
    // A chat is no document: no title block above the turns, at any scroll.
    expect(within(viewport()).queryByRole("heading")).toBeNull();
    expect(viewport().querySelector("[role=log]")?.previousElementSibling).toBeNull();
  });

  test("LV-2 the bar's name has the list's group mark, its word's tooltip says whether it runs, and it links nowhere", async () => {
    const client = await draw(true);
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    const name = within(crumbs).getByText("Planner");
    expect(name.closest("a")).toBeNull();
    const step = name.closest("[data-slot=breadcrumb-item]") as HTMLElement;
    // The glyph is the session's own row mark on the Agents page: Dispatch heard it just now.
    const glyph = () =>
      step.querySelector("svg[role=img]:not([data-testid])")?.getAttribute("aria-label") ?? null;
    expect(glyph()).toBe("Active");
    expect(within(step).getByTestId("agent-presence")).toBeDefined();
    // Upstream's agent name, over the same list, beside it: the word's tooltip says its mark's
    // words first, and the glyph matches its cross.
    const upstream = renderApp(
      <UpstreamAgentName kind="static" sessionId={SESSION} storedTitle={undefined} />,
      { client }
    );
    mounted.push(upstream);
    const upstreamMark = () =>
      within(upstream.container)
        .getByRole("img", { name: /^(Running|Unresponsive|Not running|Running state unknown)$/ })
        .getAttribute("aria-label");
    const tipRunState = async () => (await presenceTip())?.split(". ")[0];
    expect([upstreamMark(), await tipRunState()]).toEqual(["Running", "Running"]);
    await nextRegistryRead(client, () => json([{ ...AGENT, state: "unresponsive" }]));
    expect([upstreamMark(), glyph()]).toEqual(["Unresponsive", "Unresponsive"]);
    await nextRegistryRead(client, () => json([]));
    // A session the list no longer holds has no row, so no group mark.
    expect([upstreamMark(), await tipRunState(), glyph()]).toEqual([
      "Not running",
      "Not running",
      null,
    ]);
  });

  test("LV-3 the view in front names the tab after the agent, and a view behind leaves the tab alone", async () => {
    document.title = "Inbox · Dispatch";
    const client = await draw(false);
    expect(document.title).toBe("Inbox · Dispatch");
    mounted.pop()?.unmount();
    await settle(async () => {
      mounted.push(
        renderApp(<AgentConversation front sessionId={SESSION} />, {
          client,
          path: `/agents/${SESSION}/live`,
        })
      );
    });
    expect(document.title).toBe("Planner · Dispatch");
  });

  test("LV-8 the header pins the agent and the rail lists it; pressed again, it unpins it", async () => {
    const written: unknown[] = [];
    answerRequests(
      http.put(`/api/v1/me/agents/${SESSION}/state`, async ({ request }) => {
        const body = (await request.json()) as { pinned: boolean };
        written.push(body);
        agentStates = {
          [SESSION]: body.pinned
            ? { pinned_at: new Date().toISOString(), unread_replies: 0 }
            : { unread_replies: 0 },
        };
        return json(agentStates[SESSION]);
      })
    );
    const client = await draw(true);
    // The rail's other sections, which this test does not read.
    holdReads(
      "/api/v1/issues",
      "/api/v1/credential-requests",
      "/api/v1/priorities",
      "/api/v1/projects"
    );
    mounted.push(
      renderApp(<Sidebar user={{ kind: "user", login: "reader", event_head: "0" }} />, { client })
    );
    const railRow = () => screen.queryByRole("button", { name: "Unpin Planner from the sidebar" });
    const pin = screen.getByRole("button", { name: "Pin Planner" });
    expect(pin.getAttribute("aria-pressed")).toBe("false");
    expect(railRow()).toBeNull();

    await userEvent.click(pin);
    await waitFor(() => railRow() !== null);
    const unpin = screen.getByRole("button", { name: "Unpin Planner" });
    expect(unpin.getAttribute("aria-pressed")).toBe("true");

    await userEvent.click(unpin);
    await waitFor(() => railRow() === null);
    expect(screen.getByRole("button", { name: "Pin Planner" }).getAttribute("aria-pressed")).toBe(
      "false"
    );
    expect(written).toEqual([{ pinned: true }, { pinned: false }]);
  });

  test("LV-76 a turn that cannot be drawn costs that turn only: the other turns, title, header and message box stay", async () => {
    await draw(true);
    quietConsoleError();
    const { TurnMarkdown } = conversationParts;
    const drawing = spyOn(conversationParts, "TurnMarkdown").mockImplementation((props) => {
      if (props.text === "Broken.") throw new Error("this build cannot draw the turn");
      return TurnMarkdown(props);
    });
    try {
      replay([
        messageFrame(1, {
          id: "a1",
          role: "assistant",
          at: Date.now(),
          streaming: false,
          parts: [{ type: "text", text: "Looking." }],
        }),
        messageFrame(2, {
          id: "a2",
          role: "assistant",
          at: Date.now(),
          streaming: false,
          parts: [{ type: "text", text: "Broken." }],
        }),
      ]);
      expect(await screen.findByText("Looking.")).toBeDefined();
      const log = screen.getByRole("log");
      expect(within(log).getByText("This turn could not be drawn.")).toBeDefined();
      expect(within(log).queryByRole("alert")).toBeNull();
      expect(screen.queryByText("Something went wrong in this conversation.")).toBeNull();
      expect(screen.getByRole("heading", { name: "Planner" })).toBeDefined();
      expect(screen.getByRole("button", { name: "Pin Planner" })).toBeDefined();
      expect(screen.getByRole("combobox", { name: "Message Planner" })).toBeDefined();
    } finally {
      drawing.mockRestore();
    }
  });

  /** An assistant turn of `words`, at `at` on the session's clock, as frame `seq` carries it. */
  const said = (id: string, seq: number, at: number, words: string, streaming = false) =>
    messageFrame(seq, {
      id,
      role: "assistant",
      at,
      streaming,
      parts: [{ type: "text", text: words }],
    });

  test("LV-14 a turn's newest snapshot wins whatever order its frames come in, and turns stand in the session's clock order", async () => {
    await draw(true);
    const at = Date.now() - 60_000;
    // Two snapshots of a turn still streaming, the newer first.
    replay([
      said("a2", 2, at + 2_000, "Hello there", true),
      said("a2", 1, at + 2_000, "Hel", true),
    ]);
    expect(screen.getByText("Hello there")).toBeDefined();
    expect(screen.queryByText("Hel")).toBeNull();
    // The turn settles; a live frame that lost its race changes nothing, and a turn from earlier
    // on the session's clock stands before the later one, though it came last.
    const socket = sockets.latest();
    settle(() => {
      const { sub } = socket.subscribed("agent");
      for (const data of [
        said("a2", 3, at + 2_000, "Hello there."),
        said("a2", 1, at + 2_000, "Hel", true),
        said("a1", 4, at + 1_000, "First."),
      ])
        socket.receive({ type: "agent", sub, event: "frame", data });
    });
    // A streamed turn's text is drawn once per frame (LV-26).
    expect(await screen.findByText("Hello there.")).toBeDefined();
    expect(screen.queryByText("Hel")).toBeNull();
    expect(screen.queryByText("Writing…")).toBeNull();
    const log = screen.getByRole("log").textContent ?? "";
    expect(log.indexOf("First.")).toBeGreaterThan(-1);
    expect(log.indexOf("First.")).toBeLessThan(log.indexOf("Hello there."));
  });

  test("LV-15 a frame this build cannot draw is dropped, and the frames around it are drawn", async () => {
    await draw(true);
    const at = Date.now();
    replay([
      { v: 1, kind: "message", seq: 1, message: undefined },
      messageFrame(2, { id: "s1", role: "system", at, streaming: false, parts: [] }),
      messageFrame(3, {
        id: "u1",
        role: "user",
        at,
        streaming: false,
        parts: [{ type: "tool-call", toolCallId: "c1", toolName: "bash", argsText: "{}" }],
      }),
      messageFrame(4, { id: "a1", role: "assistant", at, parts: [{ type: "video" }] }),
      { v: 2, kind: "message", seq: 5, message: { id: "a2", role: "assistant", at, parts: [] } },
      said("a3", 6, at, "Still here."),
    ]);
    expect(screen.getByText("Still here.")).toBeDefined();
    expect(screen.getByRole("log").querySelectorAll("[data-message-id]")).toHaveLength(1);
    expect(screen.queryByText("This turn could not be drawn.")).toBeNull();
    expect(screen.queryByText(/Something went wrong/)).toBeNull();
  });

  /** The reader's question and the session's reply to it, as Dispatch keeps them. */
  const answered = (replyAt: string) => ({
    ...storedRead("m1", { kind: "user", id: "reader" }, "Status?", Date.parse(replyAt) - 60_000),
    replies: [storedRead("r1", planner, "Merged.", Date.parse(replyAt)).message],
  });

  /** The read marks the view writes, answered by `answer` (the cleared count by default). */
  function readMarks(answer?: (count: number) => Response | undefined): unknown[] {
    const marks: unknown[] = [];
    answerRequests(
      http.put(`/api/v1/me/agents/${SESSION}/state`, async ({ request }) => {
        marks.push(await request.json());
        const refused = answer?.(marks.length);
        if (refused !== undefined) return refused;
        agentStates = { [SESSION]: { unread_replies: 0 } };
        return json(agentStates[SESSION]);
      })
    );
    return marks;
  }

  test("LV-74 only the view in front marks the session's replies read", async () => {
    const marks = readMarks();
    const replyAt = "2026-11-20T10:00:00.000Z";
    agentStates = { [SESSION]: { unread_replies: 1 } };
    await draw(false, [answered(replyAt)]);
    await sleep(100);
    expect(marks).toEqual([]);
    for (const view of mounted.splice(0)) view.unmount();
    await draw(true, [answered(replyAt)]);
    await waitFor(() => marks.length === 1);
    expect(marks).toEqual([{ read_through: replyAt }]);
  });

  test("LV-74 a read mark that fails to save is sent again", async () => {
    const marks = readMarks((count) =>
      count === 1 ? json({ code: "UNAVAILABLE", error: "restarting" }, 503) : undefined
    );
    const replyAt = "2026-11-20T10:00:00.000Z";
    agentStates = { [SESSION]: { unread_replies: 1 } };
    await draw(true, [answered(replyAt)]);
    await waitForExpectation(() => expect(marks).toHaveLength(2), { timeout: 5_000 });
    expect(marks).toEqual([{ read_through: replyAt }, { read_through: replyAt }]);
  });

  test("LV-79 the stream connects, goes live on the session's answer, and after a drop reconnects and rebuilds from the replay", async () => {
    await draw(true);
    expect(presence()).toBe("Connecting…");
    const at = Date.now() - 60_000;
    replay([said("a1", 1, at, "Before the drop.")]);
    expect(presence()).toBeNull();
    const first = sockets.latest();
    settle(() => first.restart());
    expect(presence()).toBe("Reconnecting…");
    await waitFor(() => sockets.sockets.length === 2);
    replay([said("a1", 1, at, "Before the drop."), said("a2", 2, at + 1_000, "After the drop.")]);
    expect(presence()).toBeNull();
    expect(screen.getByText("Before the drop.")).toBeDefined();
    expect(screen.getByText("After the drop.")).toBeDefined();
  });

  describe("scroll", () => {
    let restoreGeometry: () => void = () => {};
    beforeEach(() => {
      restoreGeometry = installTranscriptGeometry();
    });
    afterEach(() => restoreGeometry());

    const START = Date.now() - 600_000;
    const me = { kind: "user", id: "reader" };
    /** Five of the reader's messages, a second apart: more than the scroller shows at once. */
    const five = () =>
      [1, 2, 3, 4, 5].map((n) => storedRead(`m${n}`, me, `Message ${n}.`, START + n * 1_000));
    const end = (turns: number) => turns * TURN_HEIGHT - VIEWPORT_HEIGHT;

    /** The reader scrolls the transcript to `top`. */
    function scrollTo(top: number): void {
      settle(() => {
        viewport().scrollTop = top;
        viewport().dispatchEvent(new Event("scroll"));
      });
    }

    /** The session streams one more turn of its own, at `at`, still writing it while `streaming`. */
    function streamTurn(seq: number, id: string, at: number, streaming = false): void {
      const socket = sockets.latest();
      settle(() => {
        socket.open();
        const { sub } = socket.subscribed("agent");
        socket.receive({
          type: "agent",
          sub,
          event: "frame",
          data: messageFrame(seq, {
            id,
            role: "assistant",
            at,
            streaming,
            parts: [{ type: "text", text: `Turn ${id}.` }],
          }),
        });
      });
    }

    const jump = () => screen.queryByRole("button", { name: /^Jump to latest/ });

    /** A float of the foot's layer just above the page's, as the update banner is: 40 px tall. */
    function BannerFloat() {
      const ref = useRef<HTMLDivElement>(null);
      useFootInset(ref, true, "banner");
      return <div data-testid="banner-float" ref={ref} style={{ position: "fixed" }} />;
    }

    /** The message box, 120 px at the foot of the screen; the jump, 40 px tall, 10 px above it;
     *  and a float of the layer above the page's. Gives back the page layer's inset, as floats
     *  read it, after each paint. */
    async function footOf(front: boolean): Promise<() => Promise<string>> {
      restoreGeometry();
      const screenFoot = window.innerHeight;
      restoreGeometry = installTranscriptGeometry({
        '[data-testid="conversation-composer"]': { top: screenFoot - 120, bottom: screenFoot },
        '[data-testid="conversation-jump"]': { top: screenFoot - 170, bottom: screenFoot - 130 },
        '[data-testid="banner-float"]': { top: screenFoot - 40, bottom: screenFoot },
      });
      Object.defineProperty(document, "elementsFromPoint", { configurable: true, value: () => [] });
      await draw(front, five());
      mounted.push(renderApp(<BannerFloat />));
      return async () => {
        await settle(nextFrame);
        return document.documentElement.style.getPropertyValue("--foot-page-inset");
      };
    }
    afterEach(() => Reflect.deleteProperty(document, "elementsFromPoint"));

    test("LV-71 floating notices keep clear of the message box, and of Jump to latest while it shows", async () => {
      const pageInset = await footOf(true);
      // A float stands 1rem above the inset: the message box's top edge.
      expect(await pageInset()).toBe("120px");
      scrollTo(0);
      expect(jump()).not.toBeNull();
      // The jump's.
      expect(await pageInset()).toBe("170px");
    });

    test("LV-71 a view behind the page holds no float off", async () => {
      const pageInset = await footOf(false);
      expect(await pageInset()).toBe("");
    });

    test("LV-65 at the live end, the view follows each turn that arrives", async () => {
      await draw(true, five());
      expect(viewport().scrollTop).toBe(end(5));
      streamTurn(1, "a1", Date.now());
      expect(viewport().scrollTop).toBe(end(6));
      streamTurn(2, "a2", Date.now() + 1);
      expect(viewport().scrollTop).toBe(end(7));
      expect(jump()).toBeNull();
    });

    test("LV-66 a scroll back stops the following, also while a turn streams", async () => {
      await draw(true, five());
      // A turn starts streaming while the reader is at the end, so the view follows it.
      streamTurn(1, "a1", Date.now(), true);
      expect(viewport().scrollTop).toBe(end(6));
      scrollTo(TURN_HEIGHT);
      // The turn goes on, and another arrives: the reader stays where they scrolled.
      streamTurn(2, "a1", Date.now(), true);
      streamTurn(3, "a2", Date.now() + 1);
      expect(viewport().scrollTop).toBe(TURN_HEIGHT);
      expect(jump()).not.toBeNull();
    });

    test("LV-67 a reader scrolled back is told how many turns arrived, and the jump takes them to the end", async () => {
      await draw(true, five());
      expect(viewport().scrollTop).toBe(end(5));
      expect(jump()).toBeNull();
      scrollTo(0);
      expect(jump()?.textContent).toBe("Jump to latest");
      streamTurn(1, "a1", Date.now());
      expect(jump()?.textContent).toBe("Jump to latest · 1 new");
      expect(viewport().scrollTop).toBe(0);
      await userEvent.click(jump() as HTMLElement);
      expect(viewport().scrollTop).toBe(end(6));
      expect(jump()).toBeNull();
    });

    test("LV-67 the jump is the conversation's command: its key takes the reader to the end too", async () => {
      await draw(true, five());
      scrollTo(0);
      expect(jump()).not.toBeNull();
      press(appKeymap, "ArrowDown", { ctrlKey: true });
      expect(viewport().scrollTop).toBe(end(5));
      expect(jump()).toBeNull();
      // At the end the command is off: the key leaves the reader where they are.
      scrollTo(end(5) - TURN_HEIGHT);
      scrollTo(end(5));
      press(appKeymap, "ArrowDown", { ctrlKey: true });
      expect(viewport().scrollTop).toBe(end(5));
    });

    test("the transcript is a region the keyboard can scroll, and its log reads out whole turns", async () => {
      await draw(true, five());
      const region = screen.getByRole("region", { name: "Messages" });
      expect(region).toBe(viewport());
      expect(region.tabIndex).toBe(0);
      const log = screen.getByRole("log", { name: "Conversation with Planner" });
      expect(log.getAttribute("aria-relevant")).toBe("additions");
      expect(log.getAttribute("aria-busy")).toBe("false");
      streamTurn(1, "a1", Date.now(), true);
      expect(log.getAttribute("aria-busy")).toBe("true");
      streamTurn(2, "a1", Date.now(), false);
      expect(log.getAttribute("aria-busy")).toBe("false");
    });

    test("LV-68 the reader's own send takes them back to the live end", async () => {
      answerRequests(
        http.post(`/api/v1/agents/${SESSION}/messages`, () =>
          json(storedRead("m6", me, "And lint.", Date.now()).message)
        )
      );
      await draw(true, five());
      scrollTo(0);
      expect(jump()).not.toBeNull();
      await userEvent.type(screen.getByRole("combobox", { name: "Message Planner" }), "And lint.");
      await userEvent.click(screen.getByRole("button", { name: /^Send message/ }));
      await waitForExpectation(() => expect(jump()).toBeNull(), { timeout: 2_000 });
      expect(viewport().scrollTop).toBe(end(document.querySelectorAll("[data-message-id]").length));
    });

    test("LV-69 a rebuild from the session's replay keeps the turn the reader was on", async () => {
      await draw(true, five());
      replay([]);
      scrollTo(TURN_HEIGHT);
      expect(turnAtTop()).toBe("dispatch:m2");
      // A reconnect's replay brings a turn from before the one being read.
      replay([
        messageFrame(1, {
          id: "a1",
          role: "assistant",
          at: START + 1_500,
          streaming: false,
          parts: [{ type: "text", text: "Earlier." }],
        }),
      ]);
      expect(turnAtTop()).toBe("dispatch:m2");
      expect(jump()).not.toBeNull();
    });

    test("LV-70 leaving the view and coming back, a sleep included, puts the reader where they were", async () => {
      const client = await draw(true, five());
      scrollTo(TURN_HEIGHT);
      expect(turnAtTop()).toBe("dispatch:m2");
      mounted.pop()?.unmount();
      mounted.push(
        renderApp(<AgentConversation front sessionId={SESSION} />, {
          client,
          path: `/agents/${SESSION}/live`,
        })
      );
      await screen.findByText("Message 5.");
      expect(turnAtTop()).toBe("dispatch:m2");
      expect(jump()).not.toBeNull();
    });
  });

  describe("composer", () => {
    /** The session's own commands and its reported settings, as its replay ends with them. */
    const commands = {
      v: 1,
      kind: "commands",
      seq: 3,
      commands: [
        { name: "compact", description: "Compact the context", source: "builtin" },
        { name: "model", description: "Switch the model", source: "builtin" },
      ],
    };
    const settings = {
      v: 1,
      kind: "settings",
      seq: 2,
      reported: true,
      model: "anthropic/opus",
      models: ["anthropic/opus", "openai/gpt"],
      thinking: null,
    };
    const box = () => screen.getByRole("combobox", { name: "Message Planner" });
    /** What the reader's sends to the session carried, in order, with the key each went under. */
    let posted: { body: string; delivery?: string; key: string | null }[] = [];

    /** Each send to the session is answered by `answer`, given what it carried. */
    function answerSends(answer: (body: { body: string }) => Response | Promise<Response>): void {
      posted = [];
      answerRequests(
        http.post(`/api/v1/agents/${SESSION}/messages`, async ({ request }) => {
          const body = (await request.json()) as { body: string; delivery?: string };
          posted.push({ ...body, key: request.headers.get("Idempotency-Key") });
          return answer(body);
        })
      );
    }

    /** Sends whose answer waits until `release`, each then stored as the reader's message. */
    function holdSends() {
      let open: () => void = () => {};
      const gate = new Promise<void>((resolve) => {
        open = resolve;
      });
      answerSends(async ({ body }) => {
        await gate;
        return json(
          storedRead(`m-${body}`, { kind: "user", id: "reader" }, body, Date.now()).message
        );
      });
      return { release: async () => settle(async () => open()) };
    }

    /** The reader types `text` and presses Send. */
    async function sendText(text: string): Promise<void> {
      await userEvent.type(box(), text);
      await userEvent.click(screen.getByRole("button", { name: /^Send message/ }));
    }

    test("LV-50 a picked agent reads as its name in the box, and the send carries its mention", async () => {
      answerReads(["/api/v1/users"], () => json({ users: [] }));
      answerReads(["/api/v1/search/results"], () => json({ results: [] }));
      answerSends(({ body }) => json(storedRead("m1", bob, body, Date.now()).message));
      await draw(true);
      replay([]);
      const field = box() as HTMLTextAreaElement;
      await userEvent.type(field, "ask @pl");
      const list = await screen.findByRole("listbox");
      await userEvent.click(await within(list).findByRole("option", { name: /^Planner/ }));
      expect(field.value).toBe("ask @Planner ");
      expect(screen.queryByRole("listbox")).toBeNull();
      await userEvent.type(field, "the plan");
      await userEvent.click(screen.getByRole("button", { name: /^Send message/ }));
      await waitForExpectation(() =>
        expect(posted.map(({ body }) => body)).toEqual([
          `ask [@Planner](dispatch://agent/${SESSION}) the plan`,
        ])
      );
      await sleep(200);
    });

    test("LV-50 a picked name the person edits goes as typed, even once typed back", async () => {
      answerReads(["/api/v1/users"], () => json({ users: [] }));
      answerReads(["/api/v1/search/results"], () => json({ results: [] }));
      answerSends(({ body }) => json(storedRead("m1", bob, body, Date.now()).message));
      await draw(true);
      replay([]);
      const field = box() as HTMLTextAreaElement;
      await userEvent.type(field, "ask @pl");
      const list = await screen.findByRole("listbox");
      await userEvent.click(await within(list).findByRole("option", { name: /^Planner/ }));
      await userEvent.type(field, "{Backspace}{Backspace}{Backspace}er");
      expect(field.value).toBe("ask @Planner");
      await userEvent.click(screen.getByRole("button", { name: /^Send message/ }));
      await waitForExpectation(() =>
        expect(posted.map(({ body }) => body)).toEqual(["ask @Planner"])
      );
      await sleep(200);
    });

    test("LV-34 the box names the agent in a short line, and the mode stands on its menu in the box", async () => {
      await draw(true);
      expect(box().getAttribute("placeholder")).toBe("Message Planner…");
      replay([commands]);
      expect(box().getAttribute("placeholder")).toBe("Message Planner…");
      const group = box().closest('[data-slot="input-group"]') as HTMLElement;
      expect(within(group).getByRole("button", { name: /^Delivery mode: \w+$/ })).toBeDefined();
    });

    test("LV-39 a send Dispatch refuses says why under the message, and Discard takes it away", async () => {
      answerSends(() => json({ code: "COMMENT_INPUT", error: "the body is too long" }, 400));
      await draw(true);
      replay([]);
      await userEvent.type(box(), "Ship it.");
      await userEvent.click(screen.getByRole("button", { name: /^Send message/ }));
      await screen.findByText("Could not send: the body is too long");
      expect(posted.map(({ body }) => body)).toEqual(["Ship it."]);
      await userEvent.click(screen.getByRole("button", { name: "Discard" }));
      await waitForExpectation(() =>
        expect(screen.queryByText("Could not send: the body is too long")).toBeNull()
      );
    });

    test("LV-45 `/` lists the session's commands above the box, and a pick writes /name", async () => {
      await draw(true);
      replay([commands]);
      await userEvent.type(box(), "/co");
      const list = screen.getByRole("listbox");
      expect(
        within(list)
          .getAllByRole("option")
          .map((row) => row.textContent)
      ).toEqual([expect.stringContaining("compact")]);
      await userEvent.click(within(list).getByRole("option"));
      expect((box() as HTMLTextAreaElement).value).toBe("/compact ");
      expect(screen.queryByRole("listbox")).toBeNull();
    });

    test("LV-45 a pick inside a sentence writes the bare name, and the caret lands just after it", async () => {
      await draw(true);
      replay([commands]);
      const field = box() as HTMLTextAreaElement;
      await userEvent.type(field, "Run  then stop");
      settle(() => {
        field.setSelectionRange(4, 4);
        field.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true }));
      });
      await userEvent.keyboard("/co");
      await userEvent.click(within(screen.getByRole("listbox")).getByRole("option"));
      expect(field.value).toBe("Run compact then stop");
      expect([field.selectionStart, field.selectionEnd]).toEqual([11, 11]);
      await userEvent.keyboard("!");
      expect(field.value).toBe("Run compact! then stop");
    });

    test("LV-51 an open list takes the arrows and Enter from the box, and Escape closes it", async () => {
      answerSends(({ body }) => json(storedRead("m1", bob, body, Date.now()).message));
      await draw(true, [], true);
      replay([commands]);
      const field = box() as HTMLTextAreaElement;
      await userEvent.type(field, "/");
      const rows = within(screen.getByRole("listbox")).getAllByRole("option");
      expect(field.getAttribute("aria-activedescendant")).toBe(rows[0]?.id ?? null);
      await userEvent.keyboard("{ArrowDown}");
      expect(field.getAttribute("aria-activedescendant")).toBe(rows[1]?.id ?? null);
      await userEvent.keyboard("{Enter}");
      expect(field.value).toBe("/model ");
      expect(screen.queryByRole("listbox")).toBeNull();
      expect(posted).toEqual([]);
      // A `/` typed again opens the list, and Escape closes it, keeping what was typed.
      await userEvent.keyboard("{Control>}a{/Control}/");
      expect(screen.getByRole("listbox")).toBeDefined();
      await userEvent.keyboard("{Escape}");
      expect(screen.queryByRole("listbox")).toBeNull();
      expect(field.value).toBe("/");
    });

    test("LV-31 Enter sends the message and empties the box, and Shift+Enter starts a new line", async () => {
      answerSends(({ body }) => json(storedRead("m1", bob, body, Date.now()).message));
      await draw(true, [], true);
      replay([]);
      const field = box() as HTMLTextAreaElement;
      await userEvent.type(field, "Ship it.{Shift>}{Enter}{/Shift}Then lint.");
      expect(field.value).toBe("Ship it.\nThen lint.");
      expect(posted).toEqual([]);
      await userEvent.keyboard("{Enter}");
      await waitForExpectation(() => expect(posted).toHaveLength(1));
      expect(posted[0]?.body).toBe("Ship it.\nThen lint.");
      expect(field.value).toBe("");
    });

    test("LV-64 a line starting with `!` goes to the session as typed, for it to run", async () => {
      answerSends(({ body }) => json(storedRead("m1", bob, body, Date.now()).message));
      await draw(true);
      replay([]);
      await userEvent.type(box(), "!git status");
      await userEvent.click(screen.getByRole("button", { name: /^Send message/ }));
      await waitForExpectation(() => expect(posted).toHaveLength(1));
      expect(posted[0]?.body).toBe("!git status");
    });

    test("LV-38 a message not yet made is named Your message, and says it is sending or waits its turn", async () => {
      const sends = holdSends();
      await draw(true);
      replay([]);
      await sendText("Ship it.");
      const first = await screen.findByRole("article", { name: "Your message" });
      expect(within(first).getByText("Your message")).toBeDefined();
      expect(first.textContent).toContain("Ship it.");
      expect(within(first).getByRole("status").textContent).toBe("Sending…");
      await sendText("And lint.");
      const held = await screen.findAllByRole("article", { name: "Your message" });
      expect(held.map((turn) => within(turn).getByRole("status").textContent)).toEqual([
        "Sending…",
        "Waiting to send",
      ]);
      await sends.release();
      await waitForExpectation(() =>
        expect(screen.queryAllByRole("article", { name: "Your message" })).toEqual([])
      );
    });

    test("LV-37 each press is its own keyed write, sent behind the one before, and still sent once the view is gone", async () => {
      const sends = holdSends();
      await draw(true);
      replay([]);
      await sendText("Ship it.");
      await sendText("And lint.");
      await waitForExpectation(() => expect(posted).toHaveLength(1));
      // The second waits for the first: nothing more goes out while it is out.
      await settle(() => new Promise((resolve) => setTimeout(resolve, 50)));
      expect(posted.map(({ body }) => body)).toEqual(["Ship it."]);
      mounted.pop()?.unmount();
      await sends.release();
      await waitForExpectation(() => expect(posted).toHaveLength(2));
      expect(posted.map(({ body }) => body)).toEqual(["Ship it.", "And lint."]);
      const [first, second] = posted.map(({ key }) => key);
      expect(first).toEqual(expect.any(String));
      expect(second).toEqual(expect.any(String));
      expect(first).not.toBe(second);
    });

    test("LV-32 Send works while the session is mid-turn, as a Send at once", async () => {
      agentsAnswer = () => json([{ ...AGENT, capabilities: ["steer", "aside"] }]);
      answerSends(({ body }) => json(storedRead("m1", bob, body, Date.now()).message));
      await draw(true);
      replay([
        messageFrame(1, {
          id: "a1",
          role: "assistant",
          at: Date.now(),
          streaming: true,
          parts: [{ type: "text", text: "Working on it" }],
        }),
      ]);
      expect(screen.getByText("Writing…")).toBeDefined();
      await sendText("Also lint.");
      await waitForExpectation(() => expect(posted).toHaveLength(1));
      expect(posted[0]).toMatchObject({ body: "Also lint.", delivery: "steer" });
    });

    test("LV-31 Send is a round arrow named Send message, the foot row's one filled control, with the help beside it", async () => {
      await draw(true);
      replay([]);
      const send = screen.getByRole("button", { name: "Send message" });
      expect(send.textContent).toBe("");
      expect(send.className.split(" ")).toContain("rounded-full");
      expect(send.querySelector("svg.lucide-arrow-up")).not.toBeNull();
      const row = send.closest('[data-slot="input-group-addon"]');
      const buttons = [...(row?.querySelectorAll("button") ?? [])];
      const filled = buttons.filter((button) => button.getAttribute("data-variant") === "default");
      expect(filled.map((button) => button.getAttribute("aria-label"))).toEqual(["Send message"]);
      expect(buttons.slice(-2).map((button) => button.getAttribute("aria-label"))).toEqual([
        HELP_LABEL,
        "Send message",
      ]);
      await userEvent.type(box(), "Ship it.");
      expect((await tooltipOf(send)).text).toContain("Send message");
    });

    test("LV-31 the box draws its focus on its own 1 px edge, not around the whole row", async () => {
      await draw(true);
      const group = box().closest('[data-slot="input-group"]');
      const focus = (group?.className.split(" ") ?? []).filter((token) =>
        token.includes(":focus-visible]:")
      );
      expect(focus.map((token) => token.slice(token.lastIndexOf("]:") + 2))).toEqual([
        "outline-1",
        "-outline-offset-1",
        "outline-focus",
      ]);
    });

    test("LV-31 the box is one rounded box on the muted fill, its edge the border's 1 px", async () => {
      await draw(true);
      const group = box().closest('[data-slot="input-group"]');
      const tokens = group?.className.split(" ") ?? [];
      expect(tokens).toEqual(
        expect.arrayContaining(["rounded-xl", "border", "border-border", "bg-muted"])
      );
      expect(
        tokens.filter((token) => ["bg-field", "bg-card", "border-input"].includes(token))
      ).toEqual([]);
    });

    test("LV-31 a quiet control in the box hovers on the accent step, which reads on its fill", async () => {
      await draw(true);
      const row = box()
        .closest('[data-slot="input-group"]')
        ?.querySelector('[data-slot="input-group-addon"]');
      expect(row?.className.split(" ")).toContain("[&_[data-variant=ghost]:hover]:bg-accent");
    });

    test("LV-36 the delivery menu leads the foot row, a quiet control led by its glyph", async () => {
      await draw(true);
      replay([]);
      const row = screen
        .getByRole("button", { name: "Send message" })
        .closest('[data-slot="input-group-addon"]');
      const first = row?.querySelector("button");
      expect(first?.getAttribute("aria-label")).toMatch(/^Delivery mode: /);
      expect(first?.getAttribute("data-variant")).toBe("ghost");
      expect(first?.firstElementChild?.matches("svg.lucide-corner-down-right")).toBe(true);
    });

    test("LV-31 below 1280 px each composer control keeps its size, its 44 px target a box around it", async () => {
      await draw(true);
      replay([settings, commands]);
      const controls = [
        screen.getByRole("button", { name: /^Delivery mode: / }),
        screen.getByRole("button", { name: HELP_LABEL }),
        screen.getByRole("button", { name: /^Send message/ }),
        await screen.findByRole("button", { name: "Model: anthropic/opus" }),
      ];
      expect(controls.map((control) => control.hasAttribute("data-hit-area"))).toEqual([
        true,
        true,
        true,
        true,
      ]);
      const row = controls[2]?.closest('[data-slot="input-group-addon"]');
      expect(row?.className.split(" ")).toContain("max-xl:gap-4");
    });

    test("LV-33 with an empty box Send is greyed and sends nothing", async () => {
      answerSends(({ body }) => json(storedRead("m1", bob, body, Date.now()).message));
      await draw(true);
      replay([]);
      const send = () => screen.getByRole("button", { name: /^Send message/ });
      expect(send()).toBeDisabled();
      await userEvent.type(box(), "   ");
      expect(send()).toBeDisabled();
      await userEvent.click(send());
      await settle(() => new Promise((resolve) => setTimeout(resolve, 50)));
      expect(posted).toEqual([]);
      await userEvent.type(box(), "Go.");
      expect(send()).toBeEnabled();
    });

    test("LV-33 with an empty box Send is a muted disc that keeps its shape, its arrow at full strength", async () => {
      await draw(true);
      replay([]);
      const send = screen.getByRole("button", { name: /^Send message/ });
      expect(send).toBeDisabled();
      const tokens = send.className.split(" ");
      expect(tokens).toEqual(
        expect.arrayContaining([
          "disabled:bg-avatar",
          "disabled:text-muted-foreground",
          "disabled:opacity-100",
        ])
      );
      expect(
        tokens.filter((token) => ["disabled:bg-muted", "disabled:opacity-50"].includes(token))
      ).toEqual([]);
    });

    test("LV-35 the draft stays with its session, across a move to another and back", async () => {
      const reviewer: Agent = { ...AGENT, session_id: "reviewer-session", title: "Reviewer" };
      agentsAnswer = () => json([AGENT, reviewer]);
      answerReads(["/api/v1/agents/reviewer-session/messages"], () => json([]));
      const client = await draw(true);
      await userEvent.type(box(), "Half a thought");
      mounted.pop()?.unmount();
      mounted.push(
        renderApp(<AgentConversation front sessionId="reviewer-session" />, {
          client,
          path: "/agents/reviewer-session/live",
        })
      );
      const other = await screen.findByRole("combobox", { name: "Message Reviewer" });
      expect((other as HTMLTextAreaElement).value).toBe("");
      // The turns' skeleton waits 200 ms before it draws; let that wait end inside act.
      await sleep(250);
      mounted.pop()?.unmount();
      mounted.push(
        renderApp(<AgentConversation front sessionId={SESSION} />, {
          client,
          path: `/agents/${SESSION}/live`,
        })
      );
      await screen.findByRole("heading", { name: "Planner" });
      expect((box() as HTMLTextAreaElement).value).toBe("Half a thought");
      await sleep(250);
    });

    test("LV-42 the box is described by the hint, which the help panel shows and the lines under the box hide", async () => {
      await draw(true);
      expect(box()).toHaveAccessibleDescription(REFERENCE_HINT);
      expect(screen.getByText(REFERENCE_HINT).className).toBe("sr-only");
      await userEvent.click(screen.getByRole("button", { name: HELP_LABEL }));
      const panel = await screen.findByRole("dialog", { name: "The message box" });
      expect(within(panel).getByText(REFERENCE_HINT)).toBeDefined();
    });

    test("LV-48 `@` opens the reference picker over the session list", async () => {
      answerReads(["/api/v1/users"], () => json({ users: [{ login: "alice" }] }));
      answerReads(["/api/v1/search/results"], () => json({ results: [] }));
      await draw(true);
      replay([]);
      await userEvent.type(box(), "@Pla");
      const list = await screen.findByRole("listbox");
      await waitForExpectation(() =>
        expect(
          within(list)
            .getAllByRole("option")
            .map((row) => row.textContent)
        ).toContainEqual(expect.stringContaining("Planner"))
      );
      await userEvent.keyboard("{Escape}");
      expect(screen.queryByRole("listbox")).toBeNull();
    });

    test("LV-53 a model picked under the box is sent as /model, and the line says it switches", async () => {
      answerSends(({ body }) => json(storedRead("switch-1", bob, body, Date.now()).message));
      await draw(true);
      replay([settings, commands]);
      await userEvent.click(screen.getByRole("button", { name: "Model: anthropic/opus" }));
      await userEvent.click(screen.getByRole("menuitemradio", { name: "openai/gpt" }));
      await screen.findByText("Switching model to openai/gpt…");
      expect(posted.map(({ body }) => body)).toEqual(["/model openai/gpt"]);
    });

    test("LV-52 the model and thinking stand quiet at the right of the one line under the box", async () => {
      await draw(true);
      replay([settings, commands]);
      const model = await screen.findByRole("button", { name: "Model: anthropic/opus" });
      expect(model.closest('[data-slot="input-group"]')).toBeNull();
      const caption = model.closest('[data-slot="composer-caption"]') as HTMLElement;
      expect(within(caption).getByText("build-host")).toBeDefined();
      expect(within(caption).getByText("no adjustable thinking")).toBeDefined();
      expect(model.getAttribute("data-size")).toBe("xs");
      expect(model.className.split(" ")).toContain("text-muted-foreground");
      expect(model.querySelector("svg.lucide-chevron-down")).toBeNull();
      const composer = caption.closest('[data-slot="composer"]') as HTMLElement;
      const group = composer.querySelector('[data-slot="input-group"]') as HTMLElement;
      // Under the box: what follows the box's own wrapper in the composer's column.
      const under: (string | null)[] = [];
      for (let next = group.parentElement?.nextElementSibling; next; next = next.nextElementSibling)
        under.push(next.getAttribute("data-slot"));
      expect(under).toEqual(["composer-caption"]);
    });

    test("LV-56 why a picker is missing is said in short under the box, in full in its tooltip and the help panel", async () => {
      await draw(true);
      replay([settings, commands]);
      const sentence =
        "This session switches its model and thinking level only at its own terminal.";
      const words = await screen.findByText("Set at its terminal");
      expect(words.closest('[data-slot="composer-caption"]')).not.toBeNull();
      expect(screen.queryByText(sentence)).toBeNull();
      expect((await tooltipOf(words)).text).toBe(sentence);
      await userEvent.click(screen.getByRole("button", { name: HELP_LABEL }));
      const panel = await screen.findByRole("dialog", { name: "The message box" });
      expect(within(panel).getByText(sentence)).toBeDefined();
    });

    test("LV-55 the line on the latest switch stands above the box", async () => {
      answerSends(({ body }) => json(storedRead("switch-1", bob, body, Date.now()).message));
      await draw(true);
      replay([settings, commands]);
      const group = box().closest('[data-slot="input-group"]') as HTMLElement;
      await userEvent.click(await screen.findByRole("button", { name: "Model: anthropic/opus" }));
      await userEvent.click(screen.getByRole("menuitemradio", { name: "openai/gpt" }));
      const status = await screen.findByRole("status");
      expect(status.textContent).toBe("Switching model to openai/gpt…");
      expect(status.compareDocumentPosition(group) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    test("LV-52 a setting shown as text names what it sets in its tooltip", async () => {
      await draw(true);
      replay([settings, commands]);
      const level = await screen.findByText("no adjustable thinking");
      expect((await tooltipOf(level)).text).toBe("Thinking level");
    });

    test("LV-59 the row under the box names the machine the listed session runs on", async () => {
      await draw(true);
      expect((await tooltipOf(screen.getByText("build-host"))).text).toBe(MACHINE_LABEL);
      expect((await tooltipOf(screen.getByText(AGENT.dir))).text).toBe(AGENT.dir);
    });

    test("LV-63 the `?` beside Send opens what the box does, and Escape closes it", async () => {
      await draw(true);
      await userEvent.click(screen.getByRole("button", { name: "What the message box does" }));
      expect(await screen.findByText("The message box")).toBeDefined();
      await userEvent.keyboard("{Escape}");
      await waitForExpectation(() => expect(screen.queryByText("The message box")).toBeNull());
    });
  });
});
