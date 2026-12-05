import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http } from "msw";
import { useEffect } from "react";
import { useLocation } from "react-router-dom";

import { sessionKey } from "@/data/session";
import { useFlags } from "@/stores/flags";
import { DispatchQueryClient } from "@/upstream/api";
import type { InboxRow, MyReplyRow } from "@/upstream/contract";
import { appKeymap } from "@/upstream/keys";
import { renderApp } from "../../../tests/app";
import { INBOX_ASKS, INBOX_READS, inboxReads, UNREAD_THREAD } from "../../../tests/inbox";
import { press } from "../../../tests/keymap";
import { answerReads, json, readFailed, waitFor } from "../../../tests/network";
import { settle } from "../../../tests/react";
import { answerRequests } from "../../../tests/upstream";
import { setWidth } from "../../../tests/viewport";
import { reader, signedInClient } from "../../../tests/writes";
import { InboxPage } from "./page";

const ask = (id: string, question: string, overrides: Partial<InboxRow> = {}): InboxRow => ({
  ...INBOX_ASKS.withOptions,
  id,
  question,
  ...overrides,
});
const ASKS = [
  ask("mine", "Which release path?", { urgency: "high" }),
  ask("theirs", "Who reviews the docs?", {
    issue: { assignee: "someone", key: "CORE-2", title: "Docs" },
    waiting_on_person: "someone",
  }),
];

const mounted: { unmount(): void }[] = [];
/** The search of each address the page was at. */
const searches: string[] = [];
let peopleReads = 0;
beforeEach(() => {
  // Below 1024 px, so no row opens in a pane, which these tests do not read.
  setWidth(900);
  peopleReads = 0;
  answerReads(["/api/v1/users"], () => {
    peopleReads += 1;
    return json({ users: [{ login: "someone" }, { login: "reader" }] });
  });
});
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  searches.splice(0);
  window.localStorage.clear();
});

function Where() {
  const { key, search } = useLocation();
  useEffect(() => {
    searches.push(search);
  }, [key, search]);
  return null;
}

async function draw(
  path: string,
  threads: MyReplyRow[] = [UNREAD_THREAD],
  client = signedInClient()
) {
  answerReads(INBOX_READS, inboxReads({ inbox: () => ASKS, replies: () => threads }));
  answerReads(["/api/v1/credentials/capabilities"], () => json({ machine_code_page: false }));
  useFlags.getState().turn("new-inbox", true);
  mounted.push(
    renderApp(
      <>
        <InboxPage />
        <Where />
      </>,
      { path, client }
    )
  );
  await screen.findByRole("heading", { name: "Inbox" });
  await waitFor(() => client.isFetching() === 0);
  await waitFor(() => screen.queryByRole("status", { name: "Loading your inbox" }) === null);
  return client;
}

/** The page drawn anew at `path`. */
async function redraw(path: string, threads?: MyReplyRow[]) {
  for (const view of mounted.splice(0)) view.unmount();
  return draw(path, threads);
}

const params = () => new URLSearchParams(searches.at(-1) ?? "");
const button = (name: string) => screen.getByRole("button", { name });
const fieldSearch = () => screen.queryByRole("searchbox", { name: "Search fields" });
const item = (name: string | RegExp) => screen.getByRole("menuitem", { name });
const checkbox = (name: string | RegExp) => screen.getByRole("menuitemcheckbox", { name });
const radio = (name: string | RegExp) => screen.findByRole("menuitemradio", { name });

describe("the Filter picker", () => {
  test("INB-74 the Filter button and f open one picker; Escape closes it and gives the focus back to Filter", async () => {
    await draw("/");
    // A menu's button carries its key, as every command button does.
    expect(button("Filter").getAttribute("aria-keyshortcuts")).toBe("F");
    await userEvent.click(button("Filter"));
    expect(fieldSearch()).not.toBeNull();
    expect(screen.getAllByRole("menuitem").map((field) => field.textContent)).toEqual([
      "Type",
      "Priority",
      "Urgency",
      "Project",
      "Assignee",
    ]);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => fieldSearch() === null);
    expect(document.activeElement).toBe(button("Filter"));
    const row = document.querySelector<HTMLElement>('[data-inbox-row="mine"]');
    settle(() => row?.focus());
    settle(() => {
      expect(press(appKeymap, "f", {}, row ?? undefined)).toBe(true);
    });
    await waitFor(() => fieldSearch() !== null);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => fieldSearch() === null);
    expect(document.activeElement).toBe(row);
  });

  test("INB-74 f opens the picker on a list that no row matches", async () => {
    await draw("/?priority=P0");
    await screen.findByText("Nothing matches this filter");
    settle(() => {
      expect(press(appKeymap, "f", {})).toBe(true);
    });
    await waitFor(() => fieldSearch() !== null);
  });

  test("INB-74 when a filter takes the row off the page, Escape gives the focus to Filter", async () => {
    await draw("/");
    const row = document.querySelector<HTMLElement>('[data-inbox-row="mine"]');
    settle(() => row?.focus());
    settle(() => {
      expect(press(appKeymap, "f", {}, row ?? undefined)).toBe(true);
    });
    await waitFor(() => fieldSearch() !== null);
    await userEvent.keyboard("urg{ArrowDown}{ArrowRight}");
    // Low holds no row, so it is folded until the search names it.
    await userEvent.type(await screen.findByRole("searchbox", { name: "Search urgency" }), "low");
    await userEvent.click(await screen.findByRole("menuitemcheckbox", { name: /^Low/ }));
    await waitFor(() => document.querySelector('[data-inbox-row="mine"]') === null);
    await userEvent.keyboard("{Escape}{Escape}");
    await waitFor(() => fieldSearch() === null);
    expect(document.activeElement).toBe(button("Filter"));
  });

  test("INB-77 only one of the header's menus is open at a time", async () => {
    await draw("/");
    await userEvent.click(button("Filter"));
    await userEvent.click(button("Display"));
    await waitFor(() => fieldSearch() === null);
    expect(item(/^Group by/)).toBeDefined();
  });

  test("INB-78 each search narrows its list, says when nothing matches, Escape steps back, and Tab closes", async () => {
    await draw("/");
    await userEvent.click(button("Filter"));
    await userEvent.keyboard("pri");
    expect(screen.getAllByRole("menuitem").map((field) => field.textContent)).toEqual(["Priority"]);
    await userEvent.keyboard("{ArrowDown}{ArrowRight}");
    const values = await screen.findByRole("searchbox", { name: "Search priority" });
    await userEvent.type(values, "zzz");
    expect(await screen.findByText("No matching priority.")).toBeDefined();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => screen.queryByRole("searchbox", { name: "Search priority" }) === null);
    expect(fieldSearch()).not.toBeNull();
    await userEvent.tab();
    await waitFor(() => fieldSearch() === null);
  });

  test("INB-76 a value with no rows under the other filters folds under one row, which lists it", async () => {
    await draw("/");
    await userEvent.click(button("Filter"));
    await userEvent.click(item("Urgency"));
    const fold = await screen.findByRole("menuitem", {
      name: /^Show \d+ options? with no matches$/,
    });
    expect(screen.queryByRole("menuitemcheckbox", { name: "Low" })).toBeNull();
    await userEvent.click(fold);
    expect(checkbox("Low")).toBeDefined();
  });

  test("INB-75 a ticked value writes its field to the address, and the others stay", async () => {
    await draw("/?sort=urgency");
    await userEvent.click(button("Filter"));
    await userEvent.click(item("Urgency"));
    await userEvent.click(await screen.findByRole("menuitemcheckbox", { name: /^High,/ }));
    expect(params().getAll("urgency")).toEqual(["high"]);
    expect(params().get("sort")).toBe("urgency");
  });

  test("INB-80 the people are read on the first open of Assignee only, then kept", async () => {
    await draw("/");
    expect(peopleReads).toBe(0);
    await userEvent.click(button("Filter"));
    await userEvent.click(item("Assignee"));
    expect(await screen.findByRole("menuitemcheckbox", { name: /^reader \(you\)/ })).toBeDefined();
    await userEvent.keyboard("{Escape}{Escape}");
    await userEvent.click(button("Filter"));
    await userEvent.click(item("Assignee"));
    await screen.findByRole("menuitemcheckbox", { name: /^someone,/ });
    expect(peopleReads).toBe(1);
  });

  test("INB-81 a failed people read says so, and the filter still works from the address", async () => {
    answerRequests(http.get("/api/v1/users", () => readFailed()));
    await draw("/?assignee=gone");
    await userEvent.click(button("Filter"));
    await userEvent.click(item("Assignee"));
    expect(await screen.findByText("Could not load the people list.")).toBeDefined();
    expect(checkbox("gone").getAttribute("aria-checked")).toBe("true");
    // Unassigned holds no row here, so it is folded.
    await userEvent.click(item(/^Show \d+ options? with no matches$/));
    await userEvent.click(await screen.findByRole("menuitemcheckbox", { name: "Unassigned" }));
    expect(params().getAll("assignee").sort()).toEqual(["gone", "unassigned"]);
  });

  test("INB-82 picking another person lists their questions under Waiting on a person", async () => {
    await draw("/");
    await userEvent.click(button("Filter"));
    await userEvent.click(item("Assignee"));
    await userEvent.click(await screen.findByRole("menuitemcheckbox", { name: /^someone,/ }));
    await userEvent.click(await screen.findByRole("menuitemcheckbox", { name: /^reader \(you\)/ }));
    await userEvent.keyboard("{Escape}{Escape}");
    await screen.findByText("Who reviews the docs?");
    expect(screen.getAllByText(/Waiting on a person/).length).toBeGreaterThan(0);
    expect(screen.queryByText("Which release path?")).toBeNull();
  });
});

describe("the chips", () => {
  const chipsRow = () => document.querySelector<HTMLElement>('[data-slot="filter-chips"]');

  test("INB-83 a set filter shows a chip under the header, and its × removes it", async () => {
    await draw("/");
    expect(chipsRow()).toBeNull();
    await redraw("/?priority=P1&priority=P2");
    const row = chipsRow();
    expect(row?.textContent).toContain("Priority");
    expect(row?.textContent).toContain("is any of");
    await userEvent.click(
      within(row ?? document.body).getByRole("button", { name: /^Remove the filter Priority/ })
    );
    expect(params().getAll("priority")).toEqual([]);
    await waitFor(() => chipsRow() === null);
  });

  test("INB-84 the agent filter is a chip, and its × keeps the search", async () => {
    await draw("/?agent=s-1&q=release");
    const row = chipsRow();
    expect(row?.textContent).toContain("Agent");
    await userEvent.click(
      within(row ?? document.body).getByRole("button", { name: /^Remove the filter Agent/ })
    );
    expect(params().get("agent")).toBeNull();
    expect(params().get("q")).toBe("release");
  });

  test("INB-85 Clear filters and Alt+Shift+F clear every filter and keep the order", async () => {
    await draw("/?priority=P1&assignee=someone&sort=urgency");
    expect(screen.getAllByRole("button", { name: "Clear filters" }).length).toBeGreaterThan(0);
    settle(() => {
      expect(press(appKeymap, "F", { altKey: true, shiftKey: true })).toBe(true);
    });
    expect(params().getAll("priority")).toEqual([]);
    expect(params().get("assignee")).toBeNull();
    expect(params().get("sort")).toBe("urgency");
  });

  test("INB-85 Alt+Shift+F moves the reader: back on their own list, another person's row goes", async () => {
    await draw("/?assignee=everyone");
    const theirs = () => document.querySelector<HTMLElement>('[data-inbox-row="theirs"]');
    const row = theirs();
    expect(row).not.toBeNull();
    settle(() => row?.focus());
    // Widened to the scan's string.
    const effect: string | undefined = appKeymap.effectOf(
      new KeyboardEvent("keydown", { key: "F", altKey: true, shiftKey: true })
    );
    expect(effect).toBe("moves the reader");
    settle(() => {
      expect(press(appKeymap, "F", { altKey: true, shiftKey: true }, row ?? undefined)).toBe(true);
    });
    await waitFor(() => theirs() === null);
  });
});

describe("Display", () => {
  const openDisplay = () =>
    settle(() => {
      expect(press(appKeymap, "V", { shiftKey: true })).toBe(true);
    });

  test("INB-86 Shift+V opens Display, whose Group by keeps upstream's groupings after Needs you", async () => {
    await draw("/");
    expect(button("Display").getAttribute("aria-keyshortcuts")).toBe("Shift+V");
    openDisplay();
    expect(item(/^Group by/).textContent).toContain("Needs you");
    await userEvent.click(item(/^Group by/));
    await radio("Needs you");
    expect(screen.getAllByRole("menuitemradio").map((choice) => choice.textContent)).toEqual([
      "Needs you",
      "Priority",
      "Urgency",
      "Type",
      "Project",
      "Assignee",
      "Waiting on",
      "None",
    ]);
    await userEvent.click(await radio("Priority"));
    expect(params().get("group")).toBe("priority");
    openDisplay();
    await userEvent.click(item(/^Sort by/));
    await userEvent.click(await radio("Urgency"));
    expect(params().get("sort")).toBe("urgency");
  });

  test("INB-87 Display closes on Escape, with the focus back on its button, on a press outside it, and on its button", async () => {
    await draw("/");
    const closed = () => screen.queryByRole("menuitem", { name: /^Sort by/ }) === null;
    await userEvent.click(button("Display"));
    expect(item(/^Sort by/)).toBeDefined();
    await userEvent.keyboard("{Escape}");
    await waitFor(closed);
    expect(document.activeElement).toBe(button("Display"));
    await userEvent.click(button("Display"));
    await userEvent.click(screen.getByRole("heading", { name: "Inbox" }));
    await waitFor(closed);
    await userEvent.click(button("Display"));
    await userEvent.click(button("Display"));
    await waitFor(closed);
  });

  test("INB-88 Thread order is kept in the browser for the reader", async () => {
    await draw("/");
    await userEvent.click(button("Display"));
    await userEvent.click(item(/^Thread order/));
    await userEvent.click(await radio("Newest first"));
    const kept = Object.keys(window.localStorage).filter((key) => key.includes("thread-order"));
    expect(kept.map((key) => window.localStorage.getItem(key))).toEqual(["newest"]);
    expect(kept[0]).toContain("reader");
  });

  test("INB-90 shows only while the list holds an unread thread and no text is typed", async () => {
    const offered = () => screen.queryByRole("button", { name: "Mark all read" }) !== null;
    await draw("/");
    expect(offered()).toBe(true);
    // The typed text keeps the unread thread listed, so only the text holds the press back.
    await redraw("/?q=core");
    expect(screen.getByRole("img", { name: "Unread" })).toBeDefined();
    expect(offered()).toBe(false);
    await redraw("/", [{ ...UNREAD_THREAD, unread: false }]);
    expect(offered()).toBe(false);
  });

  test("INB-91 sends the list's filters and read mark, and draws the rows read at once", async () => {
    const bodies: unknown[] = [];
    answerRequests(
      http.post("/api/v1/me/inbox/read", async ({ request }) => {
        bodies.push(await request.json());
        return new Promise<Response>(() => {});
      })
    );
    await draw("/?type=reply");
    expect(screen.getByRole("img", { name: "Unread" })).toBeDefined();
    settle(() => {
      expect(press(appKeymap, "u", { altKey: true })).toBe(true);
    });
    await waitFor(() => bodies.length === 1);
    expect(bodies[0]).toMatchObject({ read_through: "2026-11-25T10:00:00Z", kind: ["reply"] });
    await waitFor(() => screen.queryByRole("img", { name: "Unread" }) === null);
  });

  test("INB-104 Mark all read carries the list's narrowing and never its assignee; a Type filter of ask types offers none", async () => {
    const bodies: unknown[] = [];
    answerRequests(
      http.post("/api/v1/me/inbox/read", async ({ request }) => {
        bodies.push(await request.json());
        return new Promise<Response>(() => {});
      })
    );
    await draw("/?assignee=everyone&urgency=none&type=reply");
    await userEvent.click(button("Mark all read"));
    await waitFor(() => bodies.length === 1);
    expect(bodies[0]).toMatchObject({ kind: ["reply"], urgency: ["none"] });
    expect(Object.keys(bodies[0] as object)).not.toContain("assignee");
    await redraw("/?type=question&type=approval");
    expect(screen.queryByRole("button", { name: "Mark all read" })).toBeNull();
  });

  test("INB-92 a refused press brings the rows back and says Nothing was marked read.", async () => {
    answerRequests(
      http.post("/api/v1/me/inbox/read", () => json({ code: "FORBIDDEN", error: "no" }, 403))
    );
    await draw("/");
    await userEvent.click(button("Mark all read"));
    expect((await screen.findByRole("alert")).textContent).toBe("Nothing was marked read.");
    expect(screen.getByRole("img", { name: "Unread" })).toBeDefined();
  });

  test("INB-93 a list read asked while the press is out does not draw the rows unread again", async () => {
    answerRequests(http.post("/api/v1/me/inbox/read", () => new Promise<Response>(() => {})));
    // The app's client, which holds a read back while a write stands in for it.
    const held = new DispatchQueryClient({ defaultOptions: { queries: { retry: false } } });
    held.setQueryData(sessionKey, reader);
    const client = await draw("/", [UNREAD_THREAD], held);
    await userEvent.click(button("Mark all read"));
    await waitFor(() => screen.queryByRole("img", { name: "Unread" }) === null);
    // The list is asked again while the press is out; the read waits for the press's answer.
    act(() => {
      void client.invalidateQueries();
    });
    await waitFor(() => client.isFetching() > 0);
    await act(() => new Promise((done) => setTimeout(done, 50)));
    expect(screen.queryByRole("img", { name: "Unread" })).toBeNull();
  });
});
