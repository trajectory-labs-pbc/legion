import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { QueryClient } from "@tanstack/react-query";
import { screen } from "@testing-library/react";

import type { Agent } from "@/upstream/contract";
import { appKeymap } from "@/upstream/keys";
import { renderApp } from "../../../tests/app";
import { press } from "../../../tests/keymap";
import { answerReads, json, waitFor } from "../../../tests/network";
import { settle } from "../../../tests/react";
import { installFakeLiveSockets } from "../../../tests/upstream";
import { signedInClient } from "../../../tests/writes";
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
let copied: string[] = [];
const clipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
const mounted: { unmount(): void }[] = [];

beforeEach(() => {
  sockets = installFakeLiveSockets();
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
 *  Dispatch keeps no messages for it, and its stream has not answered yet. */
async function draw(front: boolean): Promise<QueryClient> {
  answerReads(["/api/v1/agents"], () => json([AGENT]));
  answerReads([`/api/v1/agents/${SESSION}/messages`], () => json([]));
  answerReads(["/api/v1/inbox", "/api/v1/me/replies"], () => json([]));
  answerReads(["/api/v1/me/agents/state"], () => json({}));
  const client = signedInClient();
  mounted.push(
    renderApp(<AgentConversation front={front} sessionId={SESSION} />, {
      client,
      path: `/agents/${SESSION}/live`,
    })
  );
  await screen.findByRole("heading", { name: "Planner" });
  await waitFor(() => client.isFetching() === 0);
  return client;
}

describe("AgentConversation", () => {
  test("while its stream connects with no turns, it shows still turns, not Nothing yet", async () => {
    await draw(true);
    expect(
      screen.getByRole("status", { name: "Loading the conversation with Planner" })
    ).toBeDefined();
    expect(screen.queryByText("Nothing yet")).toBeNull();
    // Once the session answers with no turns, the conversation is empty, and says so.
    const socket = sockets.latest();
    settle(() => {
      socket.open();
      const { sub } = socket.subscribed("agent");
      socket.receive({ type: "agent", sub, event: "replay", data: { frames: [] } });
    });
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
});
