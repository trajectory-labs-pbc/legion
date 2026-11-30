import { afterEach, describe, expect, test } from "bun:test";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http } from "msw";
import { useLocation } from "react-router-dom";

import type { InboxRow, MyReplyRow } from "@/upstream/contract";
import { appKeymap } from "@/upstream/keys";
import { renderApp } from "../../../tests/app";
import { INBOX_ASKS, INBOX_READS, inboxReads } from "../../../tests/inbox";
import { press } from "../../../tests/keymap";
import { answerReads, json, waitFor } from "../../../tests/network";
import { sleep } from "../../../tests/react";
import { answerRequests, replyRow } from "../../../tests/upstream";
import { reader, signedInClient } from "../../../tests/writes";
import { InboxPage } from "./page";

/** An open ask on its own issue, which the reader holds, so its row is named by the issue. */
const ask = (id: string, title: string, overrides: Partial<InboxRow> = {}): InboxRow => ({
  ...INBOX_ASKS.withOptions,
  id,
  issue: { assignee: reader.login, key: `CORE-${id}`, title },
  issue_key: `CORE-${id}`,
  question: `${title}?`,
  ...overrides,
});
const MINE = ask("1", "Release train", { urgency: "high" });
const SECOND = ask("2", "Cache warmup", { urgency: "high" });
// An ask whose turn is an agent's: it sits under Blocking, not in Needs you.
const AGENTS = ask("3", "Retry fix", { waiting_on: "agent", urgency: "blocking" });
const THREAD = replyRow("0b7d5a52-6f10-4c39-9d7e-3a2f1c0000c1", {
  subject: "Deploy notes",
  unread_count: 1,
});
const OTHER_THREAD = replyRow("0b7d5a52-6f10-4c39-9d7e-3a2f1c0000c2", {
  subject: "Billing export",
});

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
});

/** The address's search, as the address bar would show it. */
const address: { search?: string } = {};
function Address() {
  address.search = useLocation().search;
  return null;
}

/** The rows each read serves; a test changes them to change what the next read answers. */
const served: { asks: InboxRow[]; threads: MyReplyRow[] } = { asks: [], threads: [] };

async function draw(
  path = "/",
  asks: InboxRow[] = [MINE, SECOND, AGENTS],
  threads: MyReplyRow[] = [THREAD]
) {
  served.asks = asks;
  served.threads = threads;
  answerReads(INBOX_READS, inboxReads({ inbox: () => served.asks, replies: () => served.threads }));
  answerReads(["/api/v1/credentials/capabilities"], () => json({ machine_code_page: false }));
  const client = signedInClient();
  mounted.push(
    renderApp(
      <>
        <InboxPage />
        <Address />
      </>,
      { path, client }
    )
  );
  await screen.findByText("Release train");
  await waitFor(() => client.isFetching() === 0);
  return client;
}

/** A row's mark box, by the row's name. */
const box = (name: string) => screen.getByRole("checkbox", { name: `Select ${name}` });
const bar = () => document.querySelector<HTMLElement>('[data-slot="selection-bar"]');
const barText = () => bar()?.querySelector("span")?.textContent;
const rowOf = (name: string) =>
  screen.getByText(name).closest<HTMLElement>('[data-slot="list-row"]');

/** Each snooze the server is sent: the ask's id and the moment. */
function answerSnoozes(answer: (id: string) => Response | Promise<Response> = () => json({})) {
  const sent: { id: string; until: string }[] = [];
  answerRequests(
    http.put("/api/v1/me/asks/:id/snooze", async ({ params, request }) => {
      const id = String(params.id);
      const body: unknown = await request.json();
      const until =
        typeof body === "object" &&
        body !== null &&
        "snoozed_until" in body &&
        typeof body.snoozed_until === "string"
          ? body.snoozed_until
          : "";
      sent.push({ id, until });
      return answer(id);
    })
  );
  return sent;
}

/** Each dismiss the server is sent, as its body. Dispatch never answers, so what the page shows
 *  is the press's own apply. */
function holdDismisses() {
  const sent: unknown[] = [];
  answerRequests(
    http.post("/api/v1/me/inbox/dismiss", async ({ request }) => {
      sent.push(await request.json());
      return new Promise<Response>(() => {});
    })
  );
  return sent;
}

async function pickSnooze(label: string) {
  await userEvent.click(screen.getByRole("button", { name: "Snooze selected asks" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: label }));
}

describe("the Inbox's selection and its bar", () => {
  test("INB-97 each row has a mark box named for it; a click marks the row and opens nothing", async () => {
    await draw();
    for (const name of ["Release train", "Cache warmup", "Retry fix", "Deploy notes"]) {
      expect(box(name)).toBeDefined();
    }
    const before = address.search;
    await userEvent.click(box("Cache warmup"));
    expect(box("Cache warmup").getAttribute("aria-checked")).toBe("true");
    expect(rowOf("Cache warmup")?.hasAttribute("data-selected")).toBe(true);
    // The address names no row: the click marked it and opened no pane.
    expect(address.search).toBe(before);
    expect(document.querySelector('[data-slot="inbox-pane-place"]')).toBeNull();
    // While a mark is on the page, every row shows its box (LR6).
    for (const row of document.querySelectorAll('[data-slot="list-row"]')) {
      expect(row.hasAttribute("data-selecting")).toBe(true);
    }
    await userEvent.click(box("Cache warmup"));
    expect(rowOf("Cache warmup")?.hasAttribute("data-selected")).toBe(false);
    expect(bar()).toBeNull();
  });

  test("INB-99 with a mark the bar shows at the list's foot: the count, Snooze for asks, Dismiss for threads, Select all, Clear", async () => {
    await draw();
    expect(bar()).toBeNull();
    await userEvent.click(box("Release train"));
    const shown = bar();
    expect(shown?.className.split(" ")).toEqual(
      expect.arrayContaining(["absolute", "bottom-0", "inset-x-0"])
    );
    // It sits in the list's column, over the list, which keeps its last row above it.
    const column = document.querySelector<HTMLElement>('[data-slot="inbox-list"]');
    expect(column?.contains(shown ?? null)).toBe(true);
    // In a place of its own height after the list's scroller, so it covers no row.
    const place = shown?.parentElement;
    expect(place?.className.split(" ")).toEqual(
      expect.arrayContaining(["relative", "h-11", "shrink-0"])
    );
    expect(place?.previousElementSibling?.getAttribute("data-slot")).toBe("inbox-list-scroll");
    expect(barText()).toBe("1 selected");
    const named = within(shown ?? document.body);
    expect(named.getByRole("button", { name: "Snooze selected asks" })).toBeDefined();
    // Dismiss is for threads: none is marked.
    expect(named.queryByRole("button", { name: "Dismiss selected threads" })).toBeNull();
    expect(named.getByRole("button", { name: "Select all" })).toBeDefined();
    expect(named.getByRole("button", { name: "Clear selection" })).toBeDefined();

    await userEvent.click(box("Deploy notes"));
    expect(barText()).toBe("2 selected");
    expect(named.getByRole("button", { name: "Dismiss selected threads" })).toBeDefined();
    await userEvent.click(box("Release train"));
    // Snooze is for asks: only the thread is marked now.
    expect(named.queryByRole("button", { name: "Snooze selected asks" })).toBeNull();
  });

  test("INB-98 a mark on a folded row stays but is not counted; a mark whose row left both reads drops", async () => {
    const client = await draw();
    await userEvent.click(box("Retry fix"));
    await userEvent.click(box("Release train"));
    expect(barText()).toBe("2 selected");
    // Folding Blocking hides its marked row: the bar counts what the list draws.
    await userEvent.click(screen.getByRole("button", { name: /Blocking/ }));
    expect(barText()).toBe("1 selected");
    await userEvent.click(screen.getByRole("button", { name: /Blocking/ }));
    expect(barText()).toBe("2 selected");
    expect(box("Retry fix").getAttribute("aria-checked")).toBe("true");

    // The ask leaves both reads, then comes back: it comes back unmarked.
    served.asks = [MINE, SECOND];
    await act(() => client.invalidateQueries());
    await waitFor(() => screen.queryByText("Retry fix") === null);
    expect(barText()).toBe("1 selected");
    served.asks = [MINE, SECOND, AGENTS];
    await act(() => client.invalidateQueries());
    await screen.findByText("Retry fix");
    expect(box("Retry fix").getAttribute("aria-checked")).toBe("false");
    expect(barText()).toBe("1 selected");
  });

  test("INB-342 a marked row the search hides leaves the count, and comes back marked", async () => {
    await draw();
    await userEvent.click(box("Release train"));
    await userEvent.click(box("Cache warmup"));
    expect(barText()).toBe("2 selected");
    const search = screen.getByRole("searchbox", { name: "Search asks" });
    await userEvent.type(search, "cache");
    await waitFor(() => screen.queryByText("Release train") === null);
    expect(barText()).toBe("1 selected");
    await userEvent.clear(search);
    await screen.findByText("Release train");
    expect(box("Release train").getAttribute("aria-checked")).toBe("true");
    expect(barText()).toBe("2 selected");
  });

  test("INB-102 Select all marks every row the list matches, a folded one's included, until a mark changes", async () => {
    await draw();
    await userEvent.click(screen.getByRole("button", { name: /Blocking/ }));
    await userEvent.click(box("Release train"));
    await userEvent.click(
      within(bar() ?? document.body).getByRole("button", { name: "Select all" })
    );
    expect(barText()).toBe("Every row selected");
    // Select all is done: its button goes.
    expect(within(bar() ?? document.body).queryByRole("button", { name: "Select all" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Blocking/ }));
    expect(box("Retry fix").getAttribute("aria-checked")).toBe("true");
    await userEvent.click(box("Cache warmup"));
    expect(barText()).toBe("3 selected");
    // $mod+a selects all again.
    press(appKeymap, "a", { ctrlKey: true });
    await waitFor(() => barText() === "Every row selected");
  });

  test("INB-100 the bar's Snooze offers the presets and one pick snoozes each marked ask it draws; a second pick while it is out sends nothing", async () => {
    let land: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      land = resolve;
    });
    const sent = answerSnoozes(async () => {
      await held;
      return json({});
    });
    // An ask snoozed already, so Later is listed; open, it keeps the snoozing asks on the page.
    const snoozed = ask("4", "Old snooze", { snoozed_until: "2099-01-01T09:00:00Z" });
    await draw("/", [MINE, SECOND, AGENTS, snoozed]);
    await userEvent.click(screen.getByRole("button", { name: /Later/ }));
    await screen.findByText("Old snooze");
    await userEvent.click(box("Release train"));
    await userEvent.click(box("Cache warmup"));
    await userEvent.click(box("Deploy notes"));
    await userEvent.click(screen.getByRole("button", { name: "Snooze selected asks" }));
    const offered = (await screen.findAllByRole("menuitem")).map((item) => item.textContent);
    expect(offered).toEqual(["Later today", "Tomorrow", "Next week", "Until I clear it"]);
    await userEvent.click(screen.getByRole("menuitem", { name: "Next week" }));
    await waitFor(() => sent.length === 2);
    expect(sent.map(({ id }) => id).sort()).toEqual([MINE.id, SECOND.id]);
    expect(Date.parse(sent[0]?.until ?? "")).toBeGreaterThan(Date.now());
    expect(barText()).toBe("Snoozing 2…");
    // The picker stays while the snooze is out, and a second pick sends nothing, though the
    // snoozing asks are still drawn and marked in the open Later. A second write of one ask
    // waits for the first, so the count is read once the first has landed.
    expect(box("Cache warmup").getAttribute("aria-checked")).toBe("true");
    await pickSnooze("Tomorrow");
    land();
    await waitFor(() => barText() !== "Snoozing 2…");
    await sleep(50);
    expect(sent.length).toBe(2);
  });

  test("INB-101 a bulk snooze moves the asks to Later at once; a refused ask stays marked under the server's reason", async () => {
    const sent = answerSnoozes((id) =>
      id === SECOND.id
        ? json({ code: "INVALID_ARGUMENT", error: "snoozed_until must be in the future" }, 400)
        : json({})
    );
    await draw();
    await userEvent.click(box("Release train"));
    await userEvent.click(box("Cache warmup"));
    await pickSnooze("Tomorrow");
    await waitFor(() => sent.length === 2);
    await waitFor(() => (bar()?.textContent ?? "").includes("Could not snooze 1 of 2"));
    expect(bar()?.querySelector('[role="status"]')?.textContent).toBe(
      "Could not snooze 1 of 2: snoozed_until must be in the future."
    );
    // The refused ask is back in its place and marked again; the taken one left the selection.
    await screen.findByText("Cache warmup");
    expect(box("Cache warmup").getAttribute("aria-checked")).toBe("true");
    expect(barText()).toBe("1 selected");
  });

  test("INB-106 the bar stays while its snooze is out, even after the snooze emptied the list's view", async () => {
    let land: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      land = resolve;
    });
    answerSnoozes(async () => {
      await held;
      return json({});
    });
    await draw("/", [MINE, AGENTS], []);
    await userEvent.click(box("Release train"));
    await pickSnooze("Tomorrow");
    // The ask folds into Later, which starts folded: no mark is on the page, and the bar stays.
    await waitFor(() => screen.queryByText("Release train") === null);
    expect(barText()).toBe("Snoozing 1…");
    land();
    await waitFor(() => bar() === null);
  });

  test("INB-343 a late refusal marks again only the ask it refused, also after Clear", async () => {
    const lands: (() => void)[] = [];
    const sent = answerSnoozes(
      (id) =>
        new Promise<Response>((resolve) => {
          lands.push(() =>
            resolve(
              id === SECOND.id
                ? json(
                    { code: "INVALID_ARGUMENT", error: "snoozed_until must be in the future" },
                    400
                  )
                : json({})
            )
          );
        })
    );
    await draw();
    await userEvent.click(box("Release train"));
    await userEvent.click(box("Cache warmup"));
    await pickSnooze("Tomorrow");
    await waitFor(() => sent.length === 2);
    await userEvent.click(screen.getByRole("button", { name: "Clear selection" }));
    for (const land of lands) land();
    await waitFor(() => (bar()?.textContent ?? "").includes("Could not snooze 1 of 2"));
    await screen.findByText("Cache warmup");
    expect(box("Cache warmup").getAttribute("aria-checked")).toBe("true");
    expect(barText()).toBe("1 selected");
  });

  test("INB-105 Clear selection clears the marks, Select all and the standing refusal", async () => {
    answerSnoozes((id) =>
      id === SECOND.id
        ? json({ code: "INVALID_ARGUMENT", error: "snoozed_until must be in the future" }, 400)
        : json({})
    );
    await draw();
    await userEvent.click(box("Cache warmup"));
    await pickSnooze("Tomorrow");
    await waitFor(() => (bar()?.textContent ?? "").includes("Could not snooze 1 of 1"));
    await userEvent.click(
      within(bar() ?? document.body).getByRole("button", { name: "Select all" })
    );
    expect(barText()).toBe("Every row selected");
    await userEvent.click(screen.getByRole("button", { name: "Clear selection" }));
    expect(bar()).toBeNull();
    for (const checkbox of screen.getAllByRole("checkbox", { name: /^Select / })) {
      expect(checkbox.getAttribute("aria-checked")).toBe("false");
    }
  });

  test("INB-103 the bulk Dismiss names each marked thread with what the page drew in it, and the marks clear at once", async () => {
    const sent = holdDismisses();
    await draw("/", [MINE], [THREAD, OTHER_THREAD]);
    await userEvent.click(box("Deploy notes"));
    await userEvent.click(box("Billing export"));
    await userEvent.click(box("Release train"));
    await userEvent.click(screen.getByRole("button", { name: "Dismiss selected threads" }));
    // The marks clear at once, and the rows leave before Dispatch answers.
    expect(bar()).toBeNull();
    await waitFor(() => screen.queryByText("Deploy notes") === null);
    await waitFor(() => sent.length === 1);
    expect(sent[0]).toEqual({
      seen_replies: {
        [`reply:${THREAD.thread_id}`]: { version: THREAD.version },
        [`reply:${OTHER_THREAD.thread_id}`]: { version: OTHER_THREAD.version },
      },
      threads: [`reply:${THREAD.thread_id}`, `reply:${OTHER_THREAD.thread_id}`],
    });
  });

  test("INB-103 a refused bulk Dismiss puts the threads back and says so above the list", async () => {
    answerRequests(
      http.post("/api/v1/me/inbox/dismiss", () =>
        json({ code: "NOT_FOUND", error: "no such route" }, 404)
      )
    );
    await draw("/", [MINE], [THREAD, OTHER_THREAD]);
    await userEvent.click(box("Deploy notes"));
    await userEvent.click(box("Billing export"));
    await userEvent.click(screen.getByRole("button", { name: "Dismiss selected threads" }));
    const said = await screen.findByRole("alert");
    expect(said.textContent).toStartWith("Could not dismiss 2 threads:");
    // Above the list, in its column, where the bar that sent it has gone.
    const scroller = document.querySelector('[data-slot="inbox-list-scroll"]');
    expect(scroller?.contains(said)).toBe(true);
    expect(bar()).toBeNull();
    await screen.findByText("Deploy notes");
    expect(screen.getByText("Billing export")).toBeDefined();
  });
});
