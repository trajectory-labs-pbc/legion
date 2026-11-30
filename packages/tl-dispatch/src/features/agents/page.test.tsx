import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router-dom";

import type { Agent, InboxRow } from "@/upstream/contract";
import { KeymapProvider } from "@/upstream/shell";
import { renderApp } from "../../../tests/app";
import { ShellKeys } from "../../../tests/global-shell";
import { answerReads, json, waitFor } from "../../../tests/network";
import { settle } from "../../../tests/react";
import { installFakeLiveSockets, issueAsk } from "../../../tests/upstream";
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
const AGENTS = [
  { ...agent("planner-session", "Planner"), roles: ["planner"] },
  { ...agent("reviewer-session", "Reviewer"), host: "laptop-2" },
];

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

async function draw(
  path: string,
  states: Record<string, { unread_replies: number }> = {},
  ready = "Planner",
  inbox: readonly InboxRow[] = [],
  agents: readonly Agent[] = AGENTS
) {
  answerReads(["/api/v1/agents"], () => json(agents));
  answerReads(["/api/v1/inbox"], () => json(inbox));
  answerReads(["/api/v1/me/replies"], () => json([]));
  answerReads(["/api/v1/me/agents/state"], () => json(states));
  // The peek's last messages.
  answerReads(
    agents.map(({ session_id }) => `/api/v1/agents/${session_id}/messages`),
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
  // The first row, or what the page shows in its place.
  await screen.findAllByText(ready);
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

  test("its header is Agents with two views, Sessions shown and Broadcasts a tab to the other", async () => {
    await draw("/agents");
    expect(screen.getByRole("heading", { level: 1, name: "Agents" })).toBeTruthy();
    const views = screen.getByRole("navigation", { name: "Agents views" });
    const tabs = within(views).getAllByRole("link");
    expect(tabs.map((tab) => [tab.textContent, tab.getAttribute("href")])).toEqual([
      ["Sessions", "/agents"],
      ["Broadcasts", "/agents/broadcasts"],
    ]);
    expect(tabs.map((tab) => tab.getAttribute("aria-current"))).toEqual(["page", null]);
    // The view is a tab, not a control at the header's right.
    expect(screen.getAllByRole("link", { name: "Broadcasts" })).toEqual(tabs.slice(1, 2));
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
    // The turns follow the properties one body gap down (GP4), not pushed to the body's foot.
    const text = peek.querySelector("[data-slot=pane-text]");
    expect(text?.classList.contains("justify-end")).toBe(false);
    expect(text?.classList.contains("flex-1")).toBe(false);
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

describe("the Agents page's machine filter", () => {
  const rowTitles = () =>
    [...document.querySelectorAll("[data-slot=list-row]")].map((row) => row.textContent ?? "");

  test("AGT-1 ?machine= lists only that host's agents, under a chip that names the filter", async () => {
    await draw("/agents?machine=build-host");
    const titles = rowTitles();
    expect(titles.some((title) => title.includes("Planner"))).toBe(true);
    expect(titles.some((title) => title.includes("Reviewer"))).toBe(false);
    const chip = document.querySelector("[data-slot=filter-chip]");
    expect(chip?.textContent).toBe("Machineisbuild-host");
  });

  test("AGT-1 ?machine= takes upstream's comma list, and a host with no agent shows the filter's empty state", async () => {
    await draw("/agents?machine=build-host,laptop-2");
    expect(rowTitles()).toHaveLength(2);
    expect(document.querySelector("[data-slot=filter-chip]")?.textContent).toContain("is any of");
    for (const view of mounted.splice(0)) view.unmount();
    await draw("/agents?machine=nowhere", {}, "No agents match the filter");
    expect(screen.getByText("No agents match the filter")).toBeDefined();
  });

  test("the chip's × removes the filter, and every agent shows again", async () => {
    await draw("/agents?machine=build-host");
    await userEvent.click(
      screen.getByRole("button", { name: "Remove the filter Machine is build-host" })
    );
    expect(where()).toBe("/agents");
    expect(rowTitles()).toHaveLength(2);
  });

  test("removing the filter keeps an open peek", async () => {
    const session = AGENTS[0]?.session_id ?? "";
    await draw(`/agents?machine=build-host&item=${session}`);
    await userEvent.click(
      screen.getByRole("button", { name: "Remove the filter Machine is build-host" })
    );
    expect(where()).toBe(`/agents?item=${session}`);
    expect(screen.getByTestId("agent-peek")).toBeDefined();
  });

  test("Escape closes an open peek first and keeps the filter, then removes the filter", async () => {
    const session = AGENTS[0]?.session_id ?? "";
    await draw(`/agents?machine=build-host&item=${session}`);
    expect(screen.getByTestId("agent-peek")).toBeDefined();
    await userEvent.keyboard("{Escape}");
    expect(where()).toBe("/agents?machine=build-host");
    await userEvent.keyboard("{Escape}");
    expect(where()).toBe("/agents");
  });
});

describe("the Agents page's other filters from the address", () => {
  const rowTitles = () =>
    [...document.querySelectorAll("[data-slot=list-row]")].map(
      (row) => row.querySelector("[data-slot=list-row-title]")?.textContent ?? row.textContent
    );
  const chips = () =>
    [...document.querySelectorAll("[data-slot=filter-chip]")].map((chip) => chip.textContent);
  const shows = (title: string) => rowTitles().some((row) => row?.includes(title));

  test("AGT-2 ?role= lists only that role's holders, under a Role chip", async () => {
    await draw("/agents?role=planner");
    expect(shows("Planner")).toBe(true);
    expect(shows("Reviewer")).toBe(false);
    expect(chips()).toEqual(["Roleisplanner"]);
  });

  test("AGT-3 ?group= lists only the groups it names, its chip reading each by its label", async () => {
    const planner = AGENTS[0]?.session_id ?? "";
    await draw("/agents?group=needs-you", { [planner]: { unread_replies: 1 } });
    expect(shows("Planner")).toBe(true);
    expect(shows("Reviewer")).toBe(false);
    expect(chips()).toEqual(["GroupisNeeds you"]);
  });

  test("AGT-4 ?q= keeps the agents that hold every word, in the machine, the session or an open ask's issue", async () => {
    await draw("/agents?q=laptop", {}, "Reviewer");
    expect(shows("Reviewer")).toBe(true);
    expect(shows("Planner")).toBe(false);
    // The search is no chip: it is the header's search box.
    expect(chips()).toEqual([]);
    for (const view of mounted.splice(0)) view.unmount();
    await draw("/agents?q=planner%20session", {}, "Planner");
    expect(shows("Planner")).toBe(true);
    expect(shows("Reviewer")).toBe(false);
    for (const view of mounted.splice(0)) view.unmount();
    const ask = issueAsk({
      author: { id: "reviewer-session", kind: "session" },
      issue_key: "OPS-7",
    });
    await draw("/agents?q=ops-7", {}, "Reviewer", [ask]);
    expect(shows("Reviewer")).toBe(true);
    expect(shows("Planner")).toBe(false);
  });

  test("a chip's × removes its own field and keeps the others", async () => {
    await draw("/agents?machine=build-host&role=planner");
    expect(chips()).toEqual(["Machineisbuild-host", "Roleisplanner"]);
    await userEvent.click(
      screen.getByRole("button", { name: "Remove the filter Machine is build-host" })
    );
    expect(where()).toBe("/agents?role=planner");
  });

  test("Escape with no peek open removes every filter, the search too", async () => {
    await draw("/agents?machine=build-host&q=planner");
    await userEvent.keyboard("{Escape}");
    expect(where()).toBe("/agents");
    expect(rowTitles()).toHaveLength(2);
  });
});

describe("the Agents page's search box", () => {
  const box = () => screen.getByRole("searchbox", { name: "Search agents" }) as HTMLInputElement;
  const query = () => new URLSearchParams(where()?.split("?")[1]).get("q");

  test("AGT-5 shows the address's ?q=, and what is typed narrows the list and is written to ?q=", async () => {
    await draw("/agents?q=lap", {}, "Reviewer");
    expect(box().value).toBe("lap");
    await userEvent.type(box(), "top");
    expect(query()).toBe("laptop");
    expect(document.querySelectorAll("[data-slot=list-row]")).toHaveLength(1);
    await userEvent.clear(box());
    expect(where()).toBe("/agents");
    expect(document.querySelectorAll("[data-slot=list-row]")).toHaveLength(2);
  });

  test("a key typed in it is text, not a command: F opens no menu", async () => {
    await draw("/agents");
    await userEvent.type(box(), "f");
    expect(query()).toBe("f");
    // The menu opens a frame after its key, so the wait gives it that frame.
    expect(await screen.findByRole("menu", {}, { timeout: 300 }).catch(() => null)).toBeNull();
  });

  test("AGT-9 / on the list moves the focus to the box, types nothing and opens no palette", async () => {
    const opened: string[] = [];
    mounted.push(render(<ShellKeys opened={opened} />));
    await draw("/agents");
    await userEvent.keyboard("/");
    expect(document.activeElement).toBe(box());
    expect(box().value).toBe("");
    expect(opened).toEqual([]);
  });
});

describe("the Agents page's Filter menu", () => {
  const machineParam = () => new URLSearchParams(where()?.split("?")[1]).get("machine");
  /** The menu's field `name`, opened. */
  async function openField(name: string) {
    await screen.findByRole("menu");
    await userEvent.click(screen.getByRole("menuitem", { name }));
    return screen.findAllByRole("menuitemcheckbox");
  }
  const openMachines = () => openField("Machine");
  const param = (name: string) => new URLSearchParams(where()?.split("?")[1]).get(name);
  const named = (items: readonly HTMLElement[], host: string) =>
    items.find((entry) => entry.textContent?.startsWith(host)) as HTMLElement;

  test("AGT-6 F opens it, Machine lists every host with its agents, and each tick adds a host to ?machine=", async () => {
    await draw("/agents");
    await userEvent.keyboard("f");
    const hosts = await openMachines();
    expect(hosts.map((entry) => entry.textContent)).toEqual(["build-host1", "laptop-21"]);
    await userEvent.click(named(hosts, "build-host"));
    expect(machineParam()).toBe("build-host");
    // The menu stays open for the next host.
    await userEvent.click(named(await screen.findAllByRole("menuitemcheckbox"), "laptop-2"));
    expect(machineParam()).toBe("build-host,laptop-2");
  });

  test("its button opens it too, and a ticked host unticks out of the filter", async () => {
    await draw("/agents?machine=build-host,laptop-2");
    await userEvent.click(screen.getByRole("button", { name: "Filter" }));
    const hosts = await openMachines();
    expect(named(hosts, "build-host").getAttribute("aria-checked")).toBe("true");
    await userEvent.click(named(hosts, "build-host"));
    expect(machineParam()).toBe("laptop-2");
  });

  test("AGT-7 a host the filter names that no agent runs on is listed, so it can be unticked", async () => {
    await draw("/agents?machine=nowhere", {}, "No agents match the filter");
    await userEvent.keyboard("f");
    const hosts = await openMachines();
    expect(named(hosts, "nowhere").getAttribute("aria-checked")).toBe("true");
    await userEvent.click(named(hosts, "nowhere"));
    expect(where()).toBe("/agents");
  });

  test("Escape in the menu closes the menu and keeps the filter", async () => {
    await draw("/agents?machine=build-host");
    await userEvent.keyboard("f");
    await screen.findByRole("menu");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => screen.queryByRole("menu") === null);
    expect(machineParam()).toBe("build-host");
  });

  test("AGT-6 Group lists upstream's four groups with their agents, and a tick writes ?group=", async () => {
    await draw("/agents");
    await userEvent.keyboard("f");
    const groups = await openField("Group");
    expect(groups.map((entry) => entry.textContent)).toEqual([
      "Needs you",
      "Active2",
      "Idle",
      "Quiet",
    ]);
    await userEvent.click(named(groups, "Active"));
    expect(param("group")).toBe("active");
  });

  test("AGT-6 Role lists the roles live agents hold, and a tick writes ?role=", async () => {
    await draw("/agents");
    await userEvent.keyboard("f");
    const roles = await openField("Role");
    expect(roles.map((entry) => entry.textContent)).toEqual(["planner1"]);
    await userEvent.click(named(roles, "planner"));
    expect(param("role")).toBe("planner");
  });

  test("AGT-8 a long list of values has a box over it that narrows it, and a short one has none", async () => {
    const many = Array.from({ length: 9 }, (_, index) => ({
      ...agent(`host-session-${index}`, `Worker ${index}`),
      host: `host-${index}`,
    }));
    await draw("/agents", {}, "Worker 0", [], many);
    await userEvent.keyboard("f");
    expect(await openMachines()).toHaveLength(9);
    const narrow = screen.getByRole("textbox", { name: "Narrow the machine list" });
    await userEvent.type(narrow, "host-3");
    const left = screen.getAllByRole("menuitemcheckbox");
    expect(left.map((entry) => entry.textContent)).toEqual(["host-31"]);
    await userEvent.click(left[0] as HTMLElement);
    expect(param("machine")).toBe("host-3");
    await userEvent.clear(narrow);
    await userEvent.type(narrow, "nowhere");
    expect(screen.queryAllByRole("menuitemcheckbox")).toHaveLength(0);
    expect(screen.getByText("No machine matches that.")).toBeDefined();
    for (const view of mounted.splice(0)) view.unmount();
    await draw("/agents");
    await userEvent.keyboard("f");
    await openMachines();
    expect(screen.queryByRole("textbox", { name: "Narrow the machine list" })).toBeNull();
  });
});
