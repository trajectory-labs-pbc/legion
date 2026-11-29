import { afterEach, beforeEach, expect, test } from "bun:test";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http } from "msw";
import { useLocation } from "react-router-dom";

import type { Agent } from "@/upstream/contract";
import { KeymapProvider } from "@/upstream/shell";
import { renderApp } from "../../../tests/app";
import { answerReads, json, waitFor } from "../../../tests/network";
import { answerRequests, installFakeLiveSockets } from "../../../tests/upstream";
import { signedInClient } from "../../../tests/writes";
import { AgentsListPage } from "./page";

const now = Date.now();
const agent = (session: string, title: string, minutesAgo: number, capabilities: string[]) =>
  ({
    capabilities,
    dir: `/workspaces/${session}`,
    host: "build-host",
    last_activity: new Date(now - minutesAgo * 60_000).toISOString(),
    last_seen: now - 30_000,
    machine_id: "build-host",
    open_asks: 0,
    roles: [],
    session_id: session,
    state: "running",
    title,
  }) as Agent;
// The Reviewer advertises Aside alone, so a broadcast that holds it goes as an Aside until the
// sender picks a mode, and BTW leaves it out.
const AGENTS = [
  agent("planner-session", "Planner", 1, ["btw", "aside", "steer"]),
  agent("reviewer-session", "Reviewer", 2, ["aside"]),
  agent("tester-session", "Tester", 3, ["btw", "aside", "steer"]),
];
const REFUSED = "no selected session takes this broadcast";

const mounted: { unmount(): void }[] = [];
let sockets: ReturnType<typeof installFakeLiveSockets>;
beforeEach(() => {
  sockets = installFakeLiveSockets();
});
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  sockets.restore();
});

function AgentsRoute() {
  return useLocation().pathname === "/agents" ? <AgentsListPage /> : null;
}

/** Where the app stands, and what the move there handed over. */
function Where() {
  const { pathname, state } = useLocation();
  return <output aria-label="Address">{`${pathname} ${JSON.stringify(state ?? null)}`}</output>;
}
const where = () => screen.getByLabelText("Address").textContent;

/** The broadcasts Dispatch is asked to make; `answer` gives each its response. */
function broadcasts(answer: (input: Record<string, unknown>) => Response | Promise<Response>) {
  const asked: Record<string, unknown>[] = [];
  answerRequests(
    http.post("/api/v1/broadcasts", async ({ request }) => {
      const input = (await request.json()) as Record<string, unknown>;
      asked.push(input);
      return answer(input);
    })
  );
  return asked;
}

async function draw() {
  answerReads(["/api/v1/agents"], () => json(AGENTS));
  answerReads(["/api/v1/inbox"], () => json([]));
  answerReads(["/api/v1/me/replies"], () => json([]));
  answerReads(["/api/v1/me/agents/state"], () => json({}));
  answerReads(["/api/v1/broadcasts/:id"], () => undefined);
  const client = signedInClient();
  mounted.push(
    renderApp(
      <KeymapProvider>
        <AgentsRoute />
        <Where />
      </KeymapProvider>,
      { path: "/agents", client }
    )
  );
  await screen.findByText("Tester");
  await waitFor(() => client.isFetching() === 0);
}

const box = (name: string) => screen.getByRole("checkbox", { name: `Select ${name}` });
const row = (name: string) => box(name).closest("[data-slot=list-row]");
const bar = () => screen.queryByRole("group", { name: /selected$/ });
const composer = () => screen.getByRole("region", { name: "Broadcast" });
const selectedNames = () =>
  ["Planner", "Reviewer", "Tester"].filter((name) => row(name)?.hasAttribute("data-selected"));

test("a ticked row is selected: its fill, the bar's count, and a composer that names it", async () => {
  const user = userEvent.setup();
  await draw();
  expect(bar()).toBeNull();
  expect(screen.queryByRole("region", { name: "Broadcast" })).toBeNull();

  await user.click(box("Reviewer"));
  expect(selectedNames()).toEqual(["Reviewer"]);
  expect(box("Reviewer").getAttribute("aria-checked")).toBe("true");
  // Every row shows its box while a selection exists (LR6).
  expect(row("Planner")?.hasAttribute("data-selecting")).toBe(true);
  expect(within(bar() as HTMLElement).getByText("1 of 3 matching selected")).toBeTruthy();
  expect(
    within(composer()).getByRole("heading", { name: "Broadcast to 1 of 1 selected" })
  ).toBeTruthy();
  // The Reviewer takes Aside and not BTW, so the broadcast goes as an Aside, and says so.
  expect(
    within(composer()).getByText("Sending as Aside: Reviewer does not advertise BTW.")
  ).toBeTruthy();

  // Its chip takes it out of the selection.
  await user.click(
    within(composer()).getByRole("button", { name: "Remove Reviewer from this broadcast" })
  );
  expect(selectedNames()).toEqual([]);
  expect(bar()).toBeNull();
});

test("x, Shift+arrows and Ctrl+A select from the keys, Shift+click extends, and Escape clears", async () => {
  const user = userEvent.setup();
  await draw();
  await user.keyboard("j");
  await user.keyboard("x");
  expect(selectedNames()).toEqual(["Planner"]);
  await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
  expect(selectedNames()).toEqual(["Planner", "Reviewer"]);
  await user.keyboard("x");
  expect(selectedNames()).toEqual(["Planner"]);
  await user.keyboard("{Escape}");
  expect(selectedNames()).toEqual([]);
  expect(bar()).toBeNull();

  await user.keyboard("{Control>}a{/Control}");
  expect(selectedNames()).toEqual(["Planner", "Reviewer", "Tester"]);
  await user.click(within(bar() as HTMLElement).getByRole("button", { name: "Clear selection" }));
  expect(selectedNames()).toEqual([]);

  await user.click(box("Planner"));
  await user.keyboard("{Shift>}");
  await user.click(box("Tester"));
  await user.keyboard("{/Shift}");
  expect(selectedNames()).toEqual(["Planner", "Reviewer", "Tester"]);
});

test("Send makes the broadcast in the mode picked, leaving out who does not take it, and opens it", async () => {
  const user = userEvent.setup();
  const asked = broadcasts((input) =>
    json({
      author: { id: "reader", kind: "user" },
      body: input.body,
      created_at: new Date(now).toISOString(),
      delivery: input.delivery,
      excluded: [
        { reason: "does not advertise BTW", session_id: "reviewer-session", title: "Reviewer" },
      ],
      id: "broadcast-9",
      recipients: [],
    })
  );
  await draw();
  await user.click(box("Planner"));
  await user.click(box("Reviewer"));
  await user.click(within(composer()).getByRole("button", { name: "Delivery mode: Aside" }));
  await user.click(await screen.findByRole("menuitemradio", { name: "BTW" }));
  expect(within(composer()).getByText(/^Excluded: Reviewer/)).toBeTruthy();
  expect(
    within(composer()).getByRole("button", { name: "Remove Reviewer from this broadcast" })
      .textContent
  ).toContain("Reviewer · does not advertise BTW");

  await user.type(
    within(composer()).getByRole("combobox", { name: "Broadcast message" }),
    "Stand down and report status."
  );
  await user.click(within(composer()).getByRole("button", { name: "Send to 1" }));
  await waitFor(() => asked.length === 1);
  expect(asked[0]).toEqual({
    body: "Stand down and report status.",
    delivery: "btw",
    session_ids: ["planner-session"],
  });
  // The send is the only one, pressed on this visit: its broadcast opens, with who it left out.
  await waitFor(() => where()?.startsWith("/agents/broadcasts/broadcast-9 ") === true);
  expect(where()).toContain('"session_id":"reviewer-session"');
});

test("AGT-10 Ctrl+Enter in the message sends it, and sends nothing while Send refuses", async () => {
  const user = userEvent.setup();
  const asked = broadcasts(() => new Promise<Response>(() => {}));
  await draw();
  await user.click(box("Reviewer"));
  const message = within(composer()).getByRole("combobox", { name: "Broadcast message" });
  await user.type(message, "Report status.");
  // BTW reaches nobody selected: Send refuses, greyed, and its key sends nothing.
  await user.click(within(composer()).getByRole("button", { name: "Delivery mode: Aside" }));
  await user.click(await screen.findByRole("menuitemradio", { name: "BTW" }));
  const send = within(composer()).getByRole("button", { name: "No recipient" });
  expect(send.hasAttribute("disabled")).toBe(true);
  await user.click(message);
  await user.keyboard("{Control>}{Enter}{/Control}");
  expect(asked).toEqual([]);
  expect(message).toHaveProperty("value", "Report status.");

  await user.click(within(composer()).getByRole("button", { name: "Delivery mode: BTW" }));
  await user.click(await screen.findByRole("menuitemradio", { name: "Aside" }));
  expect(
    within(composer()).getByRole("button", { name: "Send to 1" }).hasAttribute("disabled")
  ).toBe(false);
  await user.click(message);
  await user.keyboard("{Control>}{Enter}{/Control}");
  await waitFor(() => asked.length === 1);
  expect(asked[0]).toEqual({
    body: "Report status.",
    delivery: "aside",
    session_ids: ["reviewer-session"],
  });
});

test("a refused send stays with Retry and Restore draft, which refuses while a broadcast is begun", async () => {
  const user = userEvent.setup();
  const asked = broadcasts(() => json({ code: "BROADCAST_EMPTY", error: REFUSED }, 400));
  await draw();
  await user.click(box("Planner"));
  const message = () => within(composer()).getByRole("combobox", { name: "Broadcast message" });
  await user.type(message(), "Keep this.");
  await user.click(within(composer()).getByRole("button", { name: "Send to 1" }));
  await waitFor(() => asked.length === 1);
  // Send empties the composer: the selection goes with the message.
  expect(screen.queryByRole("region", { name: "Broadcast" })).toBeNull();
  const sends = await screen.findByRole("region", { name: "Sends" });
  expect(await within(sends).findByText(`Could not send to 1 agent: ${REFUSED}`)).toBeTruthy();
  expect(within(sends).getByRole("button", { name: "Retry" })).toBeTruthy();
  const restore = within(sends).getByRole("button", { name: "Restore draft" });
  expect(restore.getAttribute("aria-disabled")).toBeNull();

  // A selection begun since: Restore draft would replace it, so it refuses and says why.
  await user.click(box("Tester"));
  expect(restore.getAttribute("aria-disabled")).toBe("true");
  const reason = document.getElementById(restore.getAttribute("aria-describedby") ?? "");
  expect(reason?.textContent).toStartWith("Restore draft would replace the broadcast");
  await user.click(restore);
  expect(selectedNames()).toEqual(["Tester"]);

  await user.keyboard("{Escape}");
  await user.click(restore);
  expect(message()).toHaveProperty("value", "Keep this.");
  expect(selectedNames()).toEqual(["Planner"]);
  expect(screen.queryByRole("region", { name: "Sends" })).toBeNull();
});
