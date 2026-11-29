import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router-dom";

import type { Agent } from "@/upstream/contract";
import { KeymapProvider } from "@/upstream/shell";
import { renderApp } from "../../../tests/app";
import { answerReads, json, waitFor } from "../../../tests/network";
import { settle } from "../../../tests/react";
import { installFakeLiveSockets } from "../../../tests/upstream";
import { signedInClient } from "../../../tests/writes";
import { AgentsListPage } from "./page";

const now = Date.now();
const agent = (session: string, title: string): Agent => ({
  capabilities: ["aside"],
  dir: `/workspaces/${session}`,
  host: "build-host",
  last_activity: new Date(now - 60_000).toISOString(),
  last_seen: now - 30_000,
  machine_id: "build-host",
  open_asks: 0,
  roles: [],
  session_id: session,
  state: "running",
  title,
});
const AGENTS = [agent("planner-session", "Planner"), agent("reviewer-session", "Reviewer")];

const mounted: { unmount(): void }[] = [];
let sockets: ReturnType<typeof installFakeLiveSockets>;
/** What Dispatch keeps of each session's messages, as their reads answer. */
let stored: readonly unknown[] = [];
beforeEach(() => {
  sockets = installFakeLiveSockets();
  stored = [];
});
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  sockets.restore();
});

/** A message the reader sent the session, as Dispatch keeps it. */
function readerMessage(id: string, session: string, body: string, at: number) {
  return {
    message: {
      author: { kind: "user", id: "reader" },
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
      target: session,
    },
    replies: [],
  };
}

/** The session the peek watches answers with its replay: these frames, in order. */
function replay(frames: readonly unknown[]): void {
  const socket = sockets.latest();
  settle(() => {
    socket.open();
    const { sub } = socket.subscribed("agent");
    socket.receive({ type: "agent", sub, event: "replay", data: { frames } });
  });
}

/** The page on its own address only, as the route map draws it. */
function AgentsRoute() {
  return useLocation().pathname === "/agents" ? <AgentsListPage /> : null;
}

/** Where the app stands, as the address bar shows it. */
function Where() {
  const { pathname, search } = useLocation();
  return <output>{`${pathname}${search}`}</output>;
}
const where = () => screen.getByRole("status").textContent;

async function draw(path: string, states: Record<string, { unread_replies: number }> = {}) {
  answerReads(["/api/v1/agents"], () => json(AGENTS));
  answerReads(["/api/v1/inbox", "/api/v1/me/replies"], () => json([]));
  answerReads(["/api/v1/me/agents/state"], () => json(states));
  // The peek's last messages.
  answerReads(
    AGENTS.map(({ session_id }) => `/api/v1/agents/${session_id}/messages`),
    () => json(stored)
  );
  const client = signedInClient();
  mounted.push(
    renderApp(
      <KeymapProvider>
        <AgentsRoute />
        <Where />
      </KeymapProvider>,
      { path, client }
    )
  );
  await screen.findByText("Planner");
  await waitFor(() => client.isFetching() === 0);
}

describe("the Agents page", () => {
  test("walks and opens as every list does: j moves the highlight, Enter opens the conversation", async () => {
    await draw("/agents");
    await userEvent.keyboard("j");
    const highlighted = document.querySelector("[data-slot=list-row][data-highlighted]");
    expect(highlighted?.textContent).toContain(AGENTS[0]?.title);
    await userEvent.keyboard("{Enter}");
    expect(where()).toBe(`/agents/${AGENTS[0]?.session_id}/live`);
  });

  test("a group's header shows its state as its rows draw it", async () => {
    await draw("/agents");
    const header = document.querySelector("[data-slot=group-header]");
    const row = document.querySelector("[data-slot=list-row]");
    const label = (root: Element | null) =>
      root?.querySelector('svg[role="img"]')?.getAttribute("aria-label");
    expect(label(header)).toBe("Active");
    expect(label(header)).toBe(label(row));
  });

  test("the peek is in the address, its row is current, and Escape closes it", async () => {
    await draw(`/agents?item=${AGENTS[1]?.session_id}`);
    expect(screen.getByTestId("agent-peek")).toBeDefined();
    const current = document.querySelector('[data-slot=list-row][aria-current="true"]');
    expect(current?.textContent).toContain(AGENTS[1]?.title);
    await userEvent.keyboard("{Escape}");
    expect(where()).toBe("/agents");
    expect(screen.queryByTestId("agent-peek")).toBeNull();
  });

  test("the peek is a small chat: the last turns oldest first, the agent's text among them, at 14 px", async () => {
    const session = AGENTS[1]?.session_id ?? "";
    const start = now - 60_000;
    stored = [
      readerMessage("m2", session, "Then run it once by hand.", start + 2_000),
      readerMessage("m1", session, "Why was the export slow?", start),
    ];
    await draw(`/agents?item=${session}`);
    replay([
      {
        v: 1,
        kind: "message",
        seq: 1,
        message: {
          id: "a1",
          role: "assistant",
          at: start + 1_000,
          streaming: false,
          parts: [
            { type: "tool-call", toolCallId: "t1", toolName: "status", argsText: "{}" },
            { type: "text", text: "It waited on a lock." },
          ],
        },
      },
    ]);
    const peek = screen.getByTestId("agent-peek");
    // A turn's text is read once per animation frame, so it lands a frame after the replay.
    await within(peek).findByText("It waited on a lock.");
    const turns = [...peek.querySelectorAll("article")];
    expect(turns.map((turn) => [turn.dataset.from, turn.textContent?.includes("lock")])).toEqual([
      ["person", false],
      ["agent", true],
      ["person", false],
    ]);
    expect(turns[0]?.textContent).toContain("Why was the export slow?");
    expect(turns[2]?.textContent).toContain("Then run it once by hand.");
    // Its tool call is the conversation's; the peek shows the text alone.
    expect(turns[1]?.textContent).not.toContain("status");
    expect(peek.querySelector("[data-slot=peek-turns]")?.classList.contains("text-sm")).toBe(true);
    // The turns sit at the body's foot, the newest above the Open button.
    expect(peek.querySelector("[data-slot=pane-text]")?.classList.contains("justify-end")).toBe(
      true
    );
    // What the registry says of it is named for what it is: a role and a directory.
    const properties = [...peek.querySelectorAll("[data-slot=property] dt")].map(
      (term) => term.textContent
    );
    expect(properties).toEqual(["Directory"]);
  });

  test("the Needs you band carries its rows' mark, their sum, so every band's name starts on one edge", async () => {
    const session = AGENTS[0]?.session_id ?? "";
    await draw("/agents", { [session]: { unread_replies: 2 } });
    const [band] = document.querySelectorAll("[data-slot=group-header]");
    expect(band?.textContent).toContain("Needs you");
    expect(band?.querySelector("[data-slot=attention-mark]")?.textContent).toBe("2");
  });
});
