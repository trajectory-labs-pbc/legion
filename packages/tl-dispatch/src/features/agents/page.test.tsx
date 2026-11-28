import { afterEach, describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router-dom";

import type { Agent } from "@/upstream/contract";
import { KeymapProvider } from "@/upstream/shell";
import { renderApp } from "../../../tests/app";
import { answerReads, json, waitFor } from "../../../tests/network";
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
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
});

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

async function draw(path: string) {
  answerReads(["/api/v1/agents"], () => json(AGENTS));
  answerReads(["/api/v1/inbox", "/api/v1/me/replies"], () => json([]));
  answerReads(["/api/v1/me/agents/state"], () => json({}));
  // The peek's last messages.
  answerReads(
    AGENTS.map(({ session_id }) => `/api/v1/agents/${session_id}/messages`),
    () => json([])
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
});
