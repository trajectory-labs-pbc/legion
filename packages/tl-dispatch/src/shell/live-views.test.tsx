import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { screen, waitFor as waitForExpectation } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";

import * as conversationData from "@/data/agent-conversation";
import { useLiveViewPins } from "@/data/agent-pins";
import type { Agent } from "@/upstream/contract";
import { renderApp, Sidebar } from "../../tests/app";
import { answerReads, holdReads, json } from "../../tests/network";
import { settle } from "../../tests/react";
import { installFakeLiveSockets, quietConsoleError } from "../../tests/upstream";
import { reader, signedInClient } from "../../tests/writes";
import { LiveViews } from "./live-views";

const PLANNER = "s-planner";
const REVIEWER = "s-reviewer";
const TESTER = "s-tester";
const BUILDER = "s-builder";
const TITLES: Record<string, string> = {
  [PLANNER]: "Planner",
  [REVIEWER]: "Reviewer",
  [TESTER]: "Tester",
  [BUILDER]: "Builder",
};

const agent = (sessionId: string): Agent => ({
  capabilities: ["aside"],
  dir: `/workspaces/${sessionId}`,
  host: "build-host",
  last_activity: new Date().toISOString(),
  last_seen: Date.now(),
  machine_id: "build-host",
  open_asks: 0,
  roles: [],
  session_id: sessionId,
  state: "running",
  title: TITLES[sessionId] ?? sessionId,
});

let sockets: ReturnType<typeof installFakeLiveSockets>;
/** The reader's own state of each session, as its read answers it. */
let agentStates: Record<string, { pinned_at?: string; unread_replies: number }> = {};
const mounted: { unmount(): void }[] = [];
/** Puts the address on a session's live view, or on another page with `null`. */
let setFront: (front: string | null) => void = () => {};

beforeEach(() => {
  sockets = installFakeLiveSockets();
  agentStates = {};
});

afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  sockets.restore();
  window.__dispatchLiveViews = undefined;
});

/** The live views the shell mounts, as the address moves between sessions. */
function Views() {
  const [front, set] = useState<string | null>(null);
  setFront = set;
  useLiveViewPins();
  return <LiveViews front={front} />;
}

/** The live views beside another part of the page, with the sidebar's rail on `rail`. */
function mountViews(rail = false): void {
  answerReads(["/api/v1/agents"], () => json(Object.keys(TITLES).map(agent)));
  answerReads(["/api/v1/agents/*/messages"], () => json([]));
  answerReads(["/api/v1/inbox", "/api/v1/me/replies"], () => json([]));
  answerReads(["/api/v1/me/agents/state"], () => json(agentStates));
  holdReads(
    "/api/v1/issues",
    "/api/v1/credential-requests",
    "/api/v1/priorities",
    "/api/v1/projects"
  );
  mounted.push(
    renderApp(
      <>
        <Views />
        <p>Beside the views</p>
        {rail ? <Sidebar user={reader} /> : null}
      </>,
      { client: signedInClient(), path: "/no-such-page" }
    )
  );
}

const views = () => [...document.querySelectorAll<HTMLElement>('[data-testid="agent-live-view"]')];
const mountedIds = () => views().map((view) => view.dataset.sessionId);
const viewOf = (sessionId: string) =>
  views().find((view) => view.dataset.sessionId === sessionId) ?? null;

/** Moves the address to `front`, and waits for its view to draw its session. */
async function show(front: string | null): Promise<void> {
  await settle(async () => {
    setFront(front);
  });
  if (front === null) return;
  await waitForExpectation(
    () => expect(viewOf(front)?.querySelector("h1")?.textContent).toContain(TITLES[front]),
    { timeout: 3_000 }
  );
}

/** Holds the registry's 30-second timers instead of running them, for the test to fire; other
 *  parts' timers run. A plain function, not a spy: Testing Library takes a mocked `setTimeout`
 *  for fake timers. */
function holdLingers() {
  const held: (() => void)[] = [];
  const real = window.setTimeout;
  window.setTimeout = ((handler: TimerHandler, ms?: number, ...rest: unknown[]) => {
    const registry = new Error().stack?.includes("agent-view/live-views") === true;
    if (registry && ms === 30_000 && typeof handler === "function") {
      held.push(handler as () => void);
      return -1;
    }
    return real(handler, ms, ...rest);
  }) as typeof window.setTimeout;
  return {
    held,
    restore: () => {
      window.setTimeout = real;
    },
  };
}

describe("the live views", () => {
  test("LV-72 a view outlives its route: the one in front, the one left lingering 30 s, the rest asleep", async () => {
    mountViews();
    await show(PLANNER);
    expect(mountedIds()).toEqual([PLANNER]);
    await show(REVIEWER);
    expect(mountedIds()).toEqual([PLANNER, REVIEWER]);
    expect(viewOf(PLANNER)?.dataset.front).toBe("false");
    expect(viewOf(PLANNER)?.getAttribute("aria-hidden")).toBe("true");
    expect(viewOf(REVIEWER)?.dataset.front).toBe("true");
    expect(viewOf(REVIEWER)?.hasAttribute("aria-hidden")).toBe(false);
    const lingers = holdLingers();
    try {
      await show(TESTER);
      // The first view sleeps at once: nothing of it is left on the page.
      expect(mountedIds()).toEqual([REVIEWER, TESTER]);
      // The second lingers for 30 s, then sleeps too.
      expect(lingers.held).toHaveLength(1);
      await settle(async () => lingers.held[0]?.());
      expect(mountedIds()).toEqual([TESTER]);
    } finally {
      lingers.restore();
    }
  });

  test("LV-73 coming back to a lingering view costs no new watch, and it is the same page", async () => {
    mountViews();
    await show(PLANNER);
    const socket = sockets.latest();
    await settle(async () => socket.open());
    const watches = () => socket.subscribes().filter((frame) => frame.view.kind === "agent");
    expect(watches()).toHaveLength(1);
    const page = viewOf(PLANNER);
    await show(null);
    expect(viewOf(PLANNER)).toBe(page);
    expect(page?.dataset.front).toBe("false");
    await show(PLANNER);
    expect(viewOf(PLANNER)).toBe(page);
    expect(page?.dataset.front).toBe("true");
    expect(watches()).toHaveLength(1);
    expect(socket.unsubscribes()).toEqual([]);
  });

  test("LV-75 a view that throws takes only itself down: the other view and the page around them stand", async () => {
    quietConsoleError();
    const { useAgentConversation } = conversationData;
    const drawing = spyOn(conversationData, "useAgentConversation").mockImplementation(
      (sessionId, front) => {
        if (sessionId === REVIEWER) throw new Error("a frame this build cannot read");
        return useAgentConversation(sessionId, front);
      }
    );
    try {
      mountViews();
      await show(PLANNER);
      await settle(async () => {
        setFront(REVIEWER);
      });
      await waitForExpectation(
        () =>
          expect(viewOf(REVIEWER)?.textContent).toContain("Something went wrong in this live view"),
        { timeout: 3_000 }
      );
      expect(viewOf(PLANNER)?.querySelector("h1")?.textContent).toContain("Planner");
      expect(screen.getByText("Beside the views")).toBeDefined();
    } finally {
      drawing.mockRestore();
    }
  });

  test("LV-77 an unsent draft, or a pin, keeps a sleeping view's entry; a view with neither is let go", async () => {
    agentStates = { [REVIEWER]: { pinned_at: "2026-11-01T00:00:00Z", unread_replies: 0 } };
    mountViews();
    const kept = () => Object.keys(window.__dispatchLiveViews?.views ?? {}).sort();
    const box = () => screen.getByRole("combobox", { name: "Message Planner" });
    await show(PLANNER);
    await userEvent.type(box(), "half a question");
    await show(REVIEWER);
    await show(TESTER);
    await show(BUILDER);
    // The planner (its draft) and the reviewer (its pin) sleep and are kept; the tester lingers.
    expect(mountedIds()).toEqual([TESTER, BUILDER]);
    expect(kept()).toEqual([BUILDER, PLANNER, REVIEWER, TESTER].sort());
    // Back to the planner, the tester sleeps with nothing to keep it, and is let go.
    await show(PLANNER);
    expect(kept()).toEqual([BUILDER, PLANNER, REVIEWER].sort());
    expect((box() as HTMLTextAreaElement).value).toBe("half a question");
  });

  test("LV-78 a pinned agent's rail row says live, live 30s or asleep", async () => {
    const pin = { pinned_at: "2026-11-01T00:00:00Z", unread_replies: 0 };
    agentStates = { [PLANNER]: pin, [REVIEWER]: pin, [TESTER]: pin };
    mountViews(true);
    const word = (sessionId: string) =>
      document.querySelector(`nav a[href="/agents/${sessionId}/live"]`)?.lastElementChild
        ?.lastElementChild?.textContent;
    await waitForExpectation(() => expect(word(PLANNER)).toBe("asleep"));
    await show(PLANNER);
    expect(word(PLANNER)).toBe("live");
    await show(REVIEWER);
    expect(word(PLANNER)).toBe("live 30s");
    expect(word(REVIEWER)).toBe("live");
    await show(TESTER);
    expect([word(PLANNER), word(REVIEWER), word(TESTER)]).toEqual(["asleep", "live 30s", "live"]);
  });

  test("LV-79 two views watch their sessions on the page's one socket", async () => {
    mountViews();
    await show(PLANNER);
    await show(REVIEWER);
    expect(sockets.sockets).toHaveLength(1);
    const socket = sockets.latest();
    await settle(async () => socket.open());
    const watched = socket
      .subscribes()
      .flatMap((frame) => (frame.view.kind === "agent" ? [frame.view.session_id] : []));
    expect(watched.sort()).toEqual([PLANNER, REVIEWER].sort());
  });
});
