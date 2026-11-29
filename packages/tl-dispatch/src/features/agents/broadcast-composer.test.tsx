import { afterEach, beforeEach, expect, test } from "bun:test";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http } from "msw";
import { useLayoutEffect, useState } from "react";
import { useLocation } from "react-router-dom";

import type { SendRow } from "@/data/broadcast-send";
import { useNotices } from "@/stores/notices";
import type { Agent } from "@/upstream/contract";
import { KeymapProvider } from "@/upstream/shell";
import { renderApp } from "../../../tests/app";
import { answerReads, json, waitFor } from "../../../tests/network";
import { answerRequests, installFakeLiveSockets } from "../../../tests/upstream";
import { signedInClient } from "../../../tests/writes";
import { BroadcastSends } from "./broadcast-composer";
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
  useNotices.setState({ current: undefined });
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

/** The newest notice, as the shell's status corner draws it: its words, then its action. */
function Notice() {
  const notice = useNotices((state) => state.current);
  return notice === undefined ? null : (
    <output data-testid="notice">
      {notice.text}
      {notice.action}
    </output>
  );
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
        <Notice />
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
/** The line under the message box, which the box names as its description after the hint. */
const notice = () => {
  const ids = within(composer())
    .getByRole("combobox", { name: "Broadcast message" })
    .getAttribute("aria-describedby")
    ?.split(" ");
  return ids?.[1] === undefined ? null : document.getElementById(ids[1]);
};
/** Every line on the page that counts the selection. */
const counts = () =>
  screen
    .queryAllByText(/^\d+ (of \d+ )?(matching )?selected$|selected$/)
    .filter((line) => !line.closest(".sr-only"));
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
  // The count shows once, in the bar (LR5): the composer names no count of its own.
  expect(counts().map((line) => line.textContent)).toEqual(["1 selected"]);
  expect(bar()?.contains(counts()[0] ?? null)).toBe(true);
  expect(within(composer()).queryByRole("heading")).toBeNull();
  // The chip is RF1's at both widths: 24 px, no edge, its link and its remove mark inside it,
  // each with the finger's box drawn round it below 1280 px rather than its own 44 px.
  const chip = within(screen.getByRole("list", { name: "Selected agents" })).getByRole("link", {
    name: "Reviewer",
  });
  const remove = within(composer()).getByRole("button", {
    name: "Remove Reviewer from this broadcast",
  });
  const item = chip.closest("li");
  expect(item?.className).toContain("h-6");
  expect(item?.className).toContain("hover:bg-secondary");
  expect(item?.className).not.toMatch(/\bborder\b/);
  expect(item?.contains(remove)).toBe(true);
  expect(chip.hasAttribute("data-hit-area")).toBe(true);
  expect(remove.hasAttribute("data-hit-area")).toBe(true);
  expect(item?.querySelectorAll("a")).toHaveLength(1);
  // The Reviewer takes Aside and not BTW, so the broadcast goes as an Aside, and says so.
  expect(notice()?.textContent).toBe("Sending as Aside: Reviewer does not advertise BTW.");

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
  expect(notice()?.textContent).toStartWith("Excluded: Reviewer");
  expect(
    within(composer()).getByRole("link", { name: "Reviewer · does not advertise BTW" })
  ).toBeTruthy();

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
  expect(send.getAttribute("aria-disabled")).toBe("true");
  await user.click(message);
  await user.keyboard("{Control>}{Enter}{/Control}");
  expect(asked).toEqual([]);
  expect(message).toHaveProperty("value", "Report status.");

  await user.click(within(composer()).getByRole("button", { name: "Delivery mode: BTW" }));
  await user.click(await screen.findByRole("menuitemradio", { name: "Aside" }));
  expect(
    within(composer()).getByRole("button", { name: "Send to 1" }).getAttribute("aria-disabled")
  ).toBeNull();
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

/** One late send to the Planner, as the strip draws it; `stopping` once Stop trying is pressed. */
function lateSend(markdown: string, stopping: boolean): SendRow {
  const input = { body: markdown, delivery: "btw" as const, session_ids: ["planner-session"] };
  return {
    body: { markdown, tree: undefined },
    discardable: false,
    failed: false,
    id: 1,
    line: "Still sending to 1 agent",
    row: {
      id: 1,
      send: { input, key: "send-key", picked: false, pressed: 1, selected: ["planner-session"] },
      signingOutElsewhere: false,
      status: "late",
      stopping,
      submittedAt: now,
    },
  };
}

/** Draws the strip with `send`; the function returned draws it again with another row, inside
 *  the same providers. */
function drawSends(send: SendRow, onStop: () => void) {
  const shown: { set?: (row: SendRow) => void } = {};
  function Strip() {
    const [row, setRow] = useState(send);
    useLayoutEffect(() => {
      shown.set = setRow;
    });
    return (
      <BroadcastSends
        onDiscard={() => undefined}
        onRestore={() => undefined}
        onRetry={() => undefined}
        onStop={onStop}
        restoreRefusal={undefined}
        sends={[row]}
      />
    );
  }
  mounted.push(renderApp(<Strip />, { client: signedInClient() }));
  return (row: SendRow) => act(() => shown.set?.(row));
}

test("AGT-11 a late send's Stop trying, once pressed, reads Stopping…, refuses, and keeps its focus", async () => {
  const user = userEvent.setup();
  let stops = 0;
  const redraw = drawSends(lateSend("Status?", false), () => {
    stops += 1;
  });
  await user.click(screen.getByRole("button", { name: "Stop trying" }));
  expect(stops).toBe(1);

  redraw(lateSend("Status?", true));
  const stopping = screen.getByRole("button", { name: "Stopping…" });
  expect(stopping.getAttribute("aria-disabled")).toBe("true");
  expect(stopping.hasAttribute("disabled")).toBe(false);
  expect(document.activeElement).toBe(stopping);
  const reason = document.getElementById(stopping.getAttribute("aria-describedby") ?? "");
  expect(reason?.textContent).toBe("The attempt already sent is still out.");
  await user.click(stopping);
  expect(stops).toBe(1);
});

test("AGT-12 the message box says what a pick writes there, in the broadcast box's words", async () => {
  const user = userEvent.setup();
  await draw();
  await user.click(box("Planner"));
  const ids = within(composer())
    .getByRole("combobox", { name: "Broadcast message" })
    .getAttribute("aria-describedby")
    ?.split(" ");
  const hint = document.getElementById(ids?.[0] ?? "");
  expect(hint?.textContent).toEndWith("The message goes to each agent you selected.");
});

test("AGT-13 the selection's count shows once, in the bar, and no group header says one", async () => {
  const user = userEvent.setup();
  await draw();
  const headers = () => [...document.querySelectorAll("[data-slot=group-header]")];
  await user.click(box("Planner"));
  await user.click(box("Reviewer"));
  expect(within(bar() as HTMLElement).getByText("2 selected")).toBeTruthy();
  expect(headers().some((header) => /selected/.test(header.textContent ?? ""))).toBe(false);
  expect(counts()).toHaveLength(1);
  await user.click(box("Tester"));
  expect(within(bar() as HTMLElement).getByText("3 selected")).toBeTruthy();
  expect(counts()).toHaveLength(1);
});

test("AGT-14 Ctrl+A selects every matching row with nothing selected, and the bar's Select all once one is", async () => {
  const user = userEvent.setup();
  await draw();
  await user.keyboard("{Control>}a{/Control}");
  expect(selectedNames()).toEqual(["Planner", "Reviewer", "Tester"]);
  // Every matching row is selected, so the bar offers no Select all.
  expect(within(bar() as HTMLElement).queryByRole("button", { name: "Select all" })).toBeNull();
  await user.keyboard("{Escape}");

  await user.click(box("Reviewer"));
  await user.click(within(bar() as HTMLElement).getByRole("button", { name: "Select all" }));
  expect(selectedNames()).toEqual(["Planner", "Reviewer", "Tester"]);
});

test("AGT-15 the composer links each agent it names: its chip's name, and in the Excluded and Aside lines", async () => {
  const user = userEvent.setup();
  await draw();
  await user.click(box("Reviewer"));
  const live = "/agents/reviewer-session/live";
  const chips = within(screen.getByRole("list", { name: "Selected agents" }));
  expect(chips.getByRole("link", { name: "Reviewer" }).getAttribute("href")).toBe(live);
  // The Aside line names the Reviewer, which takes Aside and not BTW.
  const aside = notice() as HTMLElement;
  expect(within(aside).getByRole("link", { name: "Reviewer" }).getAttribute("href")).toBe(live);

  await user.click(box("Planner"));
  await user.click(within(composer()).getByRole("button", { name: "Delivery mode: Aside" }));
  await user.click(await screen.findByRole("menuitemradio", { name: "BTW" }));
  const excluded = notice() as HTMLElement;
  expect(excluded.textContent).toStartWith("Excluded: Reviewer");
  expect(within(excluded).getByRole("link", { name: "Reviewer" }).getAttribute("href")).toBe(live);
});

test("AGT-16 a refused Send stays in the tab order, refused and described by why", async () => {
  const user = userEvent.setup();
  await draw();
  await user.click(box("Reviewer"));
  await user.click(within(composer()).getByRole("button", { name: "Delivery mode: Aside" }));
  await user.click(await screen.findByRole("menuitemradio", { name: "BTW" }));
  const send = within(composer()).getByRole("button", { name: "No recipient" });
  expect(send.getAttribute("aria-disabled")).toBe("true");
  const reason = document.getElementById(send.getAttribute("aria-describedby") ?? "");
  expect(reason?.textContent).toStartWith("Excluded: Reviewer");
  // The Tab after the mode picker lands on it.
  within(composer()).getByRole("button", { name: "Delivery mode: BTW" }).focus();
  await user.tab();
  expect(document.activeElement).toBe(send);
});

test("AGT-17 a send's row shows its message's first line, and gives a pointer the whole of it", async () => {
  drawSends(lateSend("Stand down.\n\nThen report status.", false), () => undefined);
  const first = await screen.findByText("Stand down.");
  await waitFor(() => first.getAttribute("title")?.includes("Then report status.") === true);
  expect(first.getAttribute("title")).toStartWith("Stand down.");
});

test("a send made while the next one is being written is a toast that links its broadcast, and leaves the strip", async () => {
  const user = userEvent.setup();
  const answer = Promise.withResolvers<void>();
  const asked = broadcasts(async (input) => {
    await answer.promise;
    return json({
      author: { id: "reader", kind: "user" },
      body: input.body,
      created_at: new Date(now).toISOString(),
      delivery: input.delivery,
      excluded: [],
      id: "broadcast-9",
      recipients: [{ session_id: "planner-session" }],
    });
  });
  await draw();
  const message = () => within(composer()).getByRole("combobox", { name: "Broadcast message" });
  await user.click(box("Planner"));
  await user.type(message(), "Stand down.");
  await user.click(within(composer()).getByRole("button", { name: "Send to 1" }));
  await waitFor(() => asked.length === 1);
  // The next broadcast is begun before Dispatch answers, so the page stays when it does.
  await user.click(box("Tester"));
  await user.type(message(), "Report status.");
  expect(await screen.findByRole("region", { name: "Sends" })).toBeTruthy();
  await act(async () => answer.resolve());

  const toast = await screen.findByTestId("notice");
  expect(toast.textContent).toStartWith("Sent to 1 agent");
  expect(within(toast).getByRole("link", { name: "Open" }).getAttribute("href")).toBe(
    "/agents/broadcasts/broadcast-9"
  );
  await waitFor(() => screen.queryByRole("region", { name: "Sends" }) === null);
  expect(where()).toStartWith("/agents ");
  expect(message()).toHaveProperty("value", "Report status.");
});
