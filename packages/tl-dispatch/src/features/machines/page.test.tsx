import { afterEach, expect, test } from "bun:test";
import { listOutset } from "@legion/ui/lib/typography";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router-dom";

import type { Agent, LauncherCredentialResp } from "@/upstream/contract";
import { KeymapProvider } from "@/upstream/shell";
import { renderApp } from "../../../tests/app";
import { answerReads, json, waitFor } from "../../../tests/network";
import { signedInClient } from "../../../tests/writes";
import { MachinePage, MachinesPage } from "./page";

type TmuxPlace = NonNullable<Agent["tmux_place"]>;

const HOST = "sand-devbox";
const SOCKET_A = "/tmp/a-socket";
const SOCKET_B = "/tmp/b-socket";
const THREE_PANES = "b05b,80x24,0,0[80x12,0,0,0,80x11,0,13{40x11,0,13,1,39x11,41,13,2}]";

const PLACE: TmuxPlace = {
  layout: THREE_PANES,
  pane_id: "%0",
  pane_index: 0,
  server_pid: "4242",
  session_name: "legion",
  socket: SOCKET_A,
  window_id: "@1",
  window_index: 0,
  window_name: "agents",
  zoomed: false,
};

function session(
  sessionId: string,
  title: string,
  place: TmuxPlace | undefined,
  extra: Partial<Agent> = {}
): Agent {
  return {
    capabilities: [],
    dir: "/w",
    host: HOST,
    last_activity: null,
    last_seen: Date.now() - 30_000,
    machine_id: HOST,
    open_asks: 0,
    roles: [],
    session_id: sessionId,
    state: "running",
    title,
    tmux_place: place,
    ...extra,
  };
}

function login(credential: string, host: string): LauncherCredentialResp {
  return {
    approved_by: "alice",
    credential_id: credential,
    expired: false,
    expires_at: new Date(Date.now() + 3 * 86_400_000).toISOString(),
    host,
    issued_at: new Date(Date.now() - 86_400_000).toISOString(),
    person: null,
    service: null,
    subject: null,
  };
}

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
});

/** The page the address is on, as the route map draws it. */
function Pages() {
  const { pathname } = useLocation();
  if (pathname === "/machines") return <MachinesPage />;
  return pathname.startsWith("/machines/") ? <MachinePage /> : null;
}

function Where() {
  const { pathname, search } = useLocation();
  return <output>{`${pathname}${search}`}</output>;
}
const where = () => screen.getByRole("status").textContent;

async function draw(
  path: string,
  agents: readonly Agent[],
  {
    states = {},
    logins = [],
  }: {
    states?: Record<string, { unread_replies: number }>;
    logins?: readonly LauncherCredentialResp[];
  } = {}
) {
  answerReads(["/api/v1/agents"], () => json(agents));
  answerReads(["/api/v1/inbox", "/api/v1/me/replies"], () => json([]));
  answerReads(["/api/v1/me/agents/state"], () => json(states));
  answerReads(["/api/v1/machine-logins"], () => json({ credentials: logins }));
  const client = signedInClient();
  mounted.push(
    renderApp(
      <KeymapProvider>
        <Pages />
        <Where />
      </KeymapProvider>,
      { path, client }
    )
  );
  await waitFor(() => client.isFetching() === 0);
}

test("every machine the agent list names is a row with its counts and a link to its page", async () => {
  await draw("/machines", [
    session("a".repeat(16), "Planner", PLACE),
    session("b".repeat(16), "Reviewer", undefined),
    session("c".repeat(16), "Tester", undefined, { host: "other box/2" }),
  ]);
  const list = await screen.findByRole("list", { name: "Machines" });
  const rows = within(list).getAllByRole("link");
  expect(rows.map((row) => row.getAttribute("href"))).toEqual([
    "/machines/other%20box%2F2",
    `/machines/${HOST}`,
  ]);
  expect(rows[1]?.textContent).toContain("2 sessions · 1 in a pane");
  expect(rows[0]?.textContent).toContain("1 session · 0 in a pane");
});

test("a list with no agent in it says that nobody is connected", async () => {
  await draw("/machines", []);
  expect(await screen.findByText("No agent is connected, so no machine is listed.")).toBeTruthy();
});

test("j moves the highlight and Enter opens the machine's page", async () => {
  await draw("/machines", [session("a".repeat(16), "Planner", PLACE)]);
  await screen.findByRole("list", { name: "Machines" });
  await userEvent.keyboard("j");
  const highlighted = document.querySelector("[data-slot=list-row][data-highlighted]");
  expect(highlighted?.textContent).toContain(HOST);
  await userEvent.keyboard("{Enter}");
  expect(where()).toBe(`/machines/${HOST}`);
});

test("the peek is in the address, lists the machine's sessions, and Escape closes it", async () => {
  await draw(`/machines?item=${HOST}`, [session("a".repeat(16), "Planner", PLACE)]);
  const peek = await screen.findByTestId("machine-peek");
  expect(within(peek).getByText("Planner")).toBeTruthy();
  // The sessions reach the pane's edges, their glyphs on the text's (IV2).
  const sessions = within(peek).getByRole("list", { name: "Sessions" });
  expect(sessions.parentElement?.className).toContain(listOutset);
  const current = document.querySelector('[data-slot=list-row][aria-current="true"]');
  expect(current?.textContent).toContain(HOST);
  await userEvent.keyboard("{Escape}");
  expect(where()).toBe("/machines");
  expect(screen.queryByTestId("machine-peek")).toBeNull();
});

test("a machine draws one part per tmux server, each with its windows and one drawn", async () => {
  const second = { ...PLACE, window_id: "@2", window_index: 1, window_name: "logs" };
  await draw(`/machines/${HOST}`, [
    session("a".repeat(16), "Planner", PLACE),
    session("b".repeat(16), "Reviewer", { ...PLACE, pane_id: "%1", pane_index: 1 }),
    session("c".repeat(16), "Logger", { ...second, layout: "b262,80x24,0,0,5", pane_id: "%5" }),
    session("d".repeat(16), "Daemon", { ...PLACE, socket: SOCKET_B, layout: "b262,80x24,0,0,0" }),
  ]);
  const page = await screen.findByRole("region", { name: `Machine ${HOST}` });
  const servers = within(page).getAllByTestId("machine-server");
  expect(servers.map((server) => server.dataset.socket)).toEqual([SOCKET_A, SOCKET_B]);
  const picks = within(servers[0] as HTMLElement).getAllByTestId("window-pick");
  expect(picks.map((pick) => pick.textContent)).toEqual(["legion:0 agents", "legion:1 logs"]);
  expect(picks[0]?.getAttribute("aria-current")).toBe("page");
  const drawing = within(servers[0] as HTMLElement).getByTestId("window-drawing");
  expect(drawing.dataset.drawn).toBe("layout");
  const panes = within(drawing).getAllByTestId("window-pane");
  expect(panes.map((pane) => pane.dataset.pane)).toEqual(["%0", "%1", "%2"]);
  expect(panes[2]?.textContent).toContain("No agent");
  expect(panes[2]?.textContent).toContain("Pane 2");
});

test("picking a window puts it in the address and draws it", async () => {
  const second = { ...PLACE, window_id: "@2", window_index: 1, window_name: "logs" };
  await draw(`/machines/${HOST}`, [
    session("a".repeat(16), "Planner", PLACE),
    session("c".repeat(16), "Logger", { ...second, layout: "b262,80x24,0,0,5", pane_id: "%5" }),
  ]);
  const user = userEvent.setup();
  await user.click(await screen.findByRole("link", { name: "legion:1 logs" }));
  await waitFor(() => where()?.startsWith(`/machines/${HOST}?window=`) === true);
  const window = new URLSearchParams(where()?.split("?")[1]).get("window");
  expect(window).toBe(`${SOCKET_A}:4242:@2`);
  const drawing = await screen.findByTestId("window-drawing");
  expect(drawing.dataset.window).toBe("@2");
});

test("a machine whose sessions are in no pane says so", async () => {
  await draw(`/machines/${HOST}`, [session("a".repeat(16), "Planner", undefined)]);
  expect(
    await screen.findByText("No session on this machine is in tmux, so there is no layout to draw.")
  ).toBeTruthy();
  expect(screen.queryByTestId("machine-server")).toBeNull();
});

test("a machine no session names says that, rather than drawing nothing", async () => {
  await draw("/machines/ghost", [session("a".repeat(16), "Planner", PLACE)]);
  expect(
    await screen.findByText("No live session reports this machine, so there is nothing to draw.")
  ).toBeTruthy();
  // Upstream offers the Agents link even here.
  const agents = screen.getByRole("link", { name: "Agents on this machine" });
  expect(agents.getAttribute("href")).toBe("/agents?machine=ghost");
  // The header's ghost button, led by the Agents glyph, so it reads as a control.
  expect(agents.getAttribute("data-variant")).toBe("ghost");
  expect(agents.firstElementChild?.tagName.toLowerCase()).toBe("svg");
});

test("the page states the age of its oldest report and marks a stale drawing", async () => {
  await draw(`/machines/${HOST}`, [
    session("a".repeat(16), "Planner", PLACE, { last_seen: Date.now() - 5 * 60_000 }),
  ]);
  expect(await screen.findByTestId("machine-drawing-age")).toBeTruthy();
  expect(
    screen.getByText("This drawing is stale: its oldest report is over three minutes old.")
  ).toBeTruthy();
});

test("a fresh drawing is not marked stale", async () => {
  await draw(`/machines/${HOST}`, [session("a".repeat(16), "Planner", PLACE)]);
  await screen.findByTestId("machine-drawing-age");
  expect(screen.queryByTestId("machine-drawing-stale")).toBeNull();
});

test("a machine name several directories share is said to be a deployment's name", async () => {
  await draw(`/machines/${HOST}`, [
    session("a".repeat(16), "Planner", PLACE, { dir: "/one" }),
    session("b".repeat(16), "Reviewer", undefined, { dir: "/two" }),
  ]);
  expect(await screen.findByTestId("machine-shared-name")).toBeTruthy();
});

test("a pane whose session the viewer has unread replies from reads Needs you", async () => {
  const id = "a".repeat(16);
  await draw(`/machines/${HOST}`, [session(id, "Planner", PLACE)], {
    states: { [id]: { unread_replies: 2 } },
  });
  const state = await screen.findByTestId("window-pane-state");
  expect(state.dataset.state).toBe("needs-you");
  expect(state.textContent).toBe("Needs you");
});

test("the machine lists its sessions and the reader's machine logins of this machine alone", async () => {
  await draw(`/machines/${HOST}`, [session("a".repeat(16), "Planner", undefined)], {
    logins: [login("cred-here", HOST), login("cred-elsewhere", "other-box")],
  });
  const sessions = await screen.findByRole("list", { name: "Sessions" });
  expect(within(sessions).getByText("Planner")).toBeTruthy();
  const agents = screen.getByRole("link", { name: "Agents on this machine" });
  expect(agents.getAttribute("href")).toBe(`/agents?machine=${HOST}`);
  const logins = await screen.findByRole("list", { name: "Machine logins" });
  expect(within(logins).getAllByRole("listitem")).toHaveLength(1);
  expect(within(logins).getByText("Approved by alice")).toBeTruthy();
});
