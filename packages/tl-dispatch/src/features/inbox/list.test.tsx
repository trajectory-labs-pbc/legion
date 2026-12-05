import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http } from "msw";
import { useEffect } from "react";
import { useLocation } from "react-router-dom";

import { focusSearchBox } from "@/commands/search-box";
import { ROW_FOCUS } from "@/parts/list";
import { useFlags } from "@/stores/flags";
import type { CredentialPendingRow, InboxRow, MyReplyRow } from "@/upstream/contract";
import { appKeymap } from "@/upstream/keys";
import { ROW_ATTRIBUTE } from "@/upstream/logic/inbox";
import { inboxQuery } from "@/upstream/queries";
import { renderApp } from "../../../tests/app";
import {
  INBOX_ASKS,
  INBOX_READS,
  inboxReads,
  PENDING_CREDENTIAL_REQUEST,
  pathOf,
  UNREAD_THREAD,
} from "../../../tests/inbox";
import { press } from "../../../tests/keymap";
import type { Move } from "../../../tests/navigation";
import {
  answerReads,
  holdReads,
  json,
  readFailed,
  readRefused,
  waitFor,
} from "../../../tests/network";
import { settle } from "../../../tests/react";
import { answerRequests } from "../../../tests/upstream";
import { setWidth } from "../../../tests/viewport";
import { signedInClient } from "../../../tests/writes";
import { InboxPage } from "./page";

const ask = (id: string, question: string, overrides: Partial<InboxRow> = {}): InboxRow => ({
  ...INBOX_ASKS.withOptions,
  id,
  question,
  ...overrides,
});
const ASKS = [
  ask("mine", "Which release path?", { urgency: "high" }),
  ask("agents", "Is the retry fixed?", { waiting_on: "agent", urgency: "blocking" }),
  ask("theirs", "Who reviews the docs?", {
    issue: { assignee: "someone", key: "CORE-2", title: "Docs" },
    waiting_on_person: "someone",
  }),
];

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  addresses.splice(0);
});

/** Each address the page was at, one entry for each move, a move in place included. */
const addresses: URLSearchParams[] = [];
/** The search text of the last address. */
const typed = () => addresses.at(-1)?.get("q") ?? "";
function Where() {
  const { key, search } = useLocation();
  useEffect(() => {
    addresses.push(new URLSearchParams(search));
  }, [key, search]);
  return null;
}

async function draw(
  path: string,
  asks: InboxRow[] = ASKS,
  threads: MyReplyRow[] = [UNREAD_THREAD],
  requests: CredentialPendingRow[] = []
): Promise<Move> {
  const { move } = await drawAnswered(path, {
    inbox: () => asks,
    replies: () => threads,
    credentialRequests: () => requests,
  });
  return move;
}

/** The new Inbox at `path`, its reads answered by `answers`; gives back the reads it asked, its
 *  client and its move to another address. */
async function drawAnswered(path: string, answers: Parameters<typeof inboxReads>[0]) {
  const { asked } = answerReads(INBOX_READS, inboxReads(answers));
  // Upstream's credential section asks whether the machine code page exists.
  answerReads(["/api/v1/credentials/capabilities"], () => json({ machine_code_page: false }));
  const client = signedInClient();
  const move: Move = {};
  useFlags.getState().turn("new-inbox", true);
  mounted.push(
    renderApp(
      <>
        <InboxPage />
        <Where />
      </>,
      { path, client, move }
    )
  );
  await screen.findByRole("heading", { name: "Inbox" });
  // Every read lands inside `act`.
  await waitFor(() => client.isFetching() === 0);
  // A skeleton that showed holds the rows a while after the reads (ES4).
  await waitFor(() => screen.queryByRole("status", { name: "Loading your inbox" }) === null);
  return { asked, client, move };
}

/** Whether `second` comes after `first` in the page. */
const follows = (first: Node, second: Node) =>
  (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

/** The list's failed state; throws, as `getBy` does, if it draws none. */
const listFailure = () => {
  const failure = document.querySelector<HTMLElement>('[data-slot="error-state"]');
  if (failure === null) throw new Error("the list drew no failure");
  return failure;
};
/** The failed list's Retry. */
const listRetry = () => within(listFailure()).getByRole("button", { name: "Retry" });
/** How many of the asked requests went to `path`. */
const requestsTo = (asked: readonly string[], path: string) =>
  asked.filter((url) => pathOf(url) === path).length;
/** The header of the group a row's line sits in. */
const headerOf = (line: string) => {
  const group = screen.getByText(line).closest<HTMLElement>("[data-list-group]")?.dataset.listGroup;
  return document.querySelector<HTMLElement>(
    `[data-list-group="${group}"] [data-slot="group-header"]`
  );
};
/** Shift+→, as the shell's window listener hands it to the key engine. */
const showMoreKey = () => press(appKeymap, "ArrowRight", { shiftKey: true });
/** A group's fold, by the words of its header. */
const fold = (name: RegExp) => screen.getByRole("button", { name });
const headers = () => document.querySelectorAll<HTMLElement>('[data-slot="group-header"]');
const bars = (line: string) =>
  within(
    screen.getByText(line).closest<HTMLElement>('[data-slot="list-row"]') ?? document.body
  ).queryByRole("img", { name: /^Urgency/ });

describe("the new Inbox's list", () => {
  // The list's own rules, below the split view, where no pane takes a row of its own.
  beforeEach(() => setWidth(900));

  test("with no ?group=, the reader's own list starts with Needs you and its mark, then the urgencies", async () => {
    await draw("/");
    await screen.findByText("Which release path?");
    const first = headers()[0];
    expect(first?.textContent).toBe("Needs you2");
    // The word is the mark's name, so the header is read once: "Needs you: 2".
    expect(within(first as HTMLElement).getByRole("button", { name: "Needs you: 2" })).toBeTruthy();
    // The thread is in Needs you; the ask whose turn is an agent's is under its urgency.
    expect(headerOf("Agent: Done.")).toBe(first ?? null);
    expect(headerOf("Is the retry fixed?")?.textContent).toContain("Blocking");
    // A row in an urgency group shows no urgency bars; one in Needs you does.
    expect(bars("Is the retry fixed?")).toBeNull();
    expect(bars("Which release path?")).not.toBeNull();
  });

  test("another person's list titles its first group Waiting on a person", async () => {
    await draw("/?assignee=someone");
    await screen.findByText("Who reviews the docs?");
    expect(headers()[0]?.textContent).toContain("Waiting on a person");
    expect(screen.queryByLabelText(/^Needs you/)).toBeNull();
  });

  test("?group=priority shows upstream's Priority bands, with no Needs you", async () => {
    await draw("/?group=priority");
    await screen.findByText("Which release path?");
    expect(screen.queryByLabelText(/^Needs you/)).toBeNull();
    expect(headerOf("Which release path?")?.textContent).toContain("No priority");
  });

  test("a snoozed ask waits in Later, which starts folded and opens on a click", async () => {
    await draw("/", [
      ...ASKS,
      ask("snoozed", "Ship on Friday?", { snoozed_until: "2099-01-01T00:00:00Z" }),
    ]);
    await screen.findByText("Which release path?");
    const later = fold(/^Later/);
    expect(later.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("Ship on Friday?")).toBeNull();
    await userEvent.click(later);
    expect(await screen.findByText("Ship on Friday?")).toBeDefined();
  });

  test("a fold is kept: the list drawn again keeps the group folded", async () => {
    await draw("/?group=priority");
    await userEvent.click(fold(/^No priority/));
    expect(screen.queryByText("Which release path?")).toBeNull();
    for (const view of mounted.splice(0)) view.unmount();
    await draw("/?group=priority");
    expect(fold(/^No priority/).getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("Which release path?")).toBeNull();
  });

  test("a group draws 50 rows, and Show more or Shift+→ in the group draws the next 50", async () => {
    const many = Array.from({ length: 101 }, (_, at) =>
      ask(`many-${at}`, `Question ${String(at).padStart(3, "0")}?`, { issue: undefined })
    );
    await draw("/?group=priority", many, []);
    const rows = () => document.querySelectorAll('[data-slot="list-row"]');
    expect(rows()).toHaveLength(50);
    await userEvent.click(screen.getByRole("button", { name: "Show 50 more in No priority" }));
    expect(rows()).toHaveLength(100);
    // Pressed with the focus outside the list, it draws nothing.
    settle(() => (document.activeElement as HTMLElement | null)?.blur());
    showMoreKey();
    expect(rows()).toHaveLength(100);
    settle(() => fold(/^No priority/).focus());
    showMoreKey();
    expect(rows()).toHaveLength(101);
    expect(screen.queryByRole("button", { name: /^Show \d+ more/ })).toBeNull();
  });

  test("upstream's credential requests and Blocked on you stand above the list", async () => {
    await draw("/", ASKS, [], [PENDING_CREDENTIAL_REQUEST]);
    const requests = await screen.findByRole("heading", { name: "Credential requests" });
    // The reader's own ask and the request: the thread and the others' asks wait on no decision.
    const blocked = await screen.findByText(/^Blocked on you: 2 items/);
    const firstGroup = headers()[0];
    expect(firstGroup).toBeDefined();
    for (const part of [requests, blocked]) {
      expect(firstGroup !== undefined && follows(part, firstGroup)).toBe(true);
    }
  });

  test("the Dismissed view draws the credential requests and no Blocked on you", async () => {
    await draw("/?show=dismissed", ASKS, [], [PENDING_CREDENTIAL_REQUEST]);
    expect(await screen.findByRole("heading", { name: "Credential requests" })).toBeDefined();
    expect(screen.queryByText(/^Blocked on you/)).toBeNull();
  });

  test("a list narrowed to an agent draws the credential requests and no Blocked on you", async () => {
    // The agent's one ask waits on the agent, so the turn narrows it away and the list is empty.
    const byAgent = ask("by-agent", "Which shard?", {
      author: { kind: "session", id: "agent-1", origin: { session_title: "Release planner" } },
      waiting_on: "agent",
    });
    await draw(
      "/?agent=agent-1&section=needs-you",
      [...ASKS, byAgent],
      [],
      [PENDING_CREDENTIAL_REQUEST]
    );
    expect(await screen.findByRole("heading", { name: "Credential requests" })).toBeDefined();
    expect(screen.queryByText(/^Blocked on you/)).toBeNull();
    // Named as its ask wrote it, not by the address's id.
    expect(screen.getByText("No open asks from Release planner")).toBeDefined();
  });

  test("a row reads its stored markdown as plain words", async () => {
    await draw("/", [ask("marked", "Ship the **train** today?", { issue: undefined })], []);
    expect(await screen.findByText("Ship the train today?")).toBeDefined();
    expect(screen.queryByText(/\*\*/)).toBeNull();
  });

  test("ES5 a sort, a field filter or an assignee change keeps the rows, ready after each move", async () => {
    // Newer than the reader's high ask and less urgent, so the sort moves it below that ask.
    const later = ask("later", "Is the note ready?", {
      urgency: "low",
      created_at: "2026-11-26T08:00:00Z",
    });
    const move = await draw("/", [...ASKS, later]);
    await screen.findByText("Which release path?");
    const row = (line: string) => screen.getByText(line);
    /** After a move, inside `act`: the list that draws `line` is ready. */
    const ready = (line: string) =>
      expect(row(line).closest('[data-slot="read-boundary"]')?.getAttribute("data-state")).toBe(
        "ready"
      );
    expect(follows(row("Is the note ready?"), row("Which release path?"))).toBe(true);
    settle(() => move.to?.("/?sort=urgency"));
    ready("Which release path?");
    expect(follows(row("Which release path?"), row("Is the note ready?"))).toBe(true);
    settle(() => move.to?.("/?sort=urgency&urgency=high"));
    ready("Which release path?");
    // The filter took out the rows it excludes.
    expect(screen.queryByText("Is the retry fixed?")).toBeNull();
    expect(screen.queryByText("Is the note ready?")).toBeNull();
    // Another person's list, from the asks already held.
    settle(() => move.to?.("/?sort=urgency&assignee=someone"));
    ready("Who reviews the docs?");
    expect(screen.queryByText("Which release path?")).toBeNull();
  });

  test("an empty list says that nothing needs the reader", async () => {
    await draw("/", [], []);
    expect(await screen.findByText("Nothing needs you")).toBeDefined();
  });
});

describe("the new Inbox's failed list", () => {
  test("an asks read refused beside a failed threads read keeps Retry, which asks the threads again", async () => {
    const { asked } = await drawAnswered("/", {
      inbox: () => readRefused(403),
      replies: readFailed,
    });
    const failure = listFailure();
    expect(failure.textContent).toContain("Could not load your inbox.");
    const threadsBefore = requestsTo(asked, "/api/v1/me/replies");
    const asksBefore = requestsTo(asked, "/api/v1/inbox");
    await userEvent.click(listRetry());
    await waitFor(() => requestsTo(asked, "/api/v1/me/replies") > threadsBefore);
    await settle(async () => {});
    // The refused asks read is not asked again.
    expect(requestsTo(asked, "/api/v1/inbox")).toBe(asksBefore);
  });

  test("a refetch of the refused asks read leaves Retry idle, since Retry does not ask it", async () => {
    let held = false;
    const { client } = await drawAnswered("/", {
      inbox: () => (held ? undefined : readRefused(403)),
      replies: readFailed,
    });
    held = true;
    settle(() => void client.refetchQueries({ queryKey: inboxQuery().queryKey }));
    await waitFor(() => client.isFetching({ queryKey: inboxQuery().queryKey }) > 0);
    await settle(async () => {});
    expect(listRetry().getAttribute("aria-busy")).toBeNull();
  });

  test("Retry shows busy while a read it asks is out", async () => {
    let held = false;
    await drawAnswered("/", {
      inbox: () => readRefused(403),
      replies: () => (held ? undefined : readFailed()),
    });
    held = true;
    await userEvent.click(listRetry());
    await waitFor(() => listRetry().getAttribute("aria-busy") === "true");
  });

  test("a Retry answered by a refusal hands its focus to the failure's title", async () => {
    let threadsDown = true;
    await drawAnswered("/", {
      inbox: () => readRefused(403),
      replies: () => (threadsDown ? readFailed() : [UNREAD_THREAD]),
    });
    threadsDown = false;
    await userEvent.click(listRetry());
    await waitFor(() => listFailure().querySelector("button") === null);
    await settle(async () => {});
    expect(document.activeElement?.textContent).toBe("You cannot see your inbox.");
    expect(listFailure().contains(document.activeElement)).toBe(true);
  });

  test("an asks read refused alone says the reader cannot see the Inbox, with no Retry", async () => {
    await drawAnswered("/", { inbox: () => readRefused(403) });
    const failure = listFailure();
    expect(failure.textContent).toContain("You cannot see your inbox.");
    expect(failure.querySelector("button")).toBeNull();
  });
});

describe("the reading pane", () => {
  /** A row's own button, by a line of its text. */
  const rowButton = (line: string) => screen.getAllByText(line)[0]?.closest("button") ?? null;
  const pane = () => screen.queryByRole("complementary", { name: "Reading pane" });
  /** A window `width` px wide, where the pane's head reads the issue's subscribers, and there
   *  are none. */
  const at = (width: number) => {
    setWidth(width);
    answerReads(["/api/v1/issues/:key/subscribers"], () => json([]));
  };

  test("INB-6 INB-48 from 1024 px a row is selected at once, and a click shows another in the pane", async () => {
    at(1100);
    await draw("/");
    // The row and, where it is the one selected at once, the pane.
    await screen.findAllByText("Which release path?");
    expect(document.querySelectorAll('[aria-current="true"]')).toHaveLength(1);
    await userEvent.click(rowButton("Is the retry fixed?") as HTMLElement);
    expect(rowButton("Is the retry fixed?")?.getAttribute("aria-current")).toBe("true");
    expect(rowButton("Which release path?")?.getAttribute("aria-current")).toBeNull();
    expect(
      within(pane() as HTMLElement).getAllByText("Is the retry fixed?").length
    ).toBeGreaterThan(0);
  });

  test("INB-7 ?item= naming a row in folded Later opens Later and shows the row", async () => {
    at(1440);
    await draw("/?item=snoozed", [
      ...ASKS,
      ask("snoozed", "Ship on Friday?", { snoozed_until: "2099-01-01T00:00:00Z" }),
    ]);
    await screen.findAllByText("Which release path?");
    await waitFor(() => fold(/^Later/).getAttribute("aria-expanded") === "true");
    expect(rowButton("Ship on Friday?")?.getAttribute("aria-current")).toBe("true");
    // The pane can draw the question after it opens on the row.
    await waitFor(() => within(pane() as HTMLElement).queryAllByText("Ship on Friday?").length > 0);
  });

  test("INB-8 INB-28 a list that answers while its skeleton is held scrolls to the ?item= row once it draws", async () => {
    at(1440);
    answerReads(INBOX_READS, inboxReads({ inbox: () => ASKS, replies: () => [UNREAD_THREAD] }));
    answerReads(["/api/v1/credentials/capabilities"], () => json({ machine_code_page: false }));
    // The asks read waits until the skeleton shows; the handler added last answers first.
    const released = Promise.withResolvers<void>();
    answerRequests(
      http.get("/api/v1/inbox", async () => {
        await released.promise;
        return json(ASKS);
      })
    );
    // happy-dom lays nothing out, so the ?item= row is stood below the window, where the page
    // must scroll to it: upstream's `placeInView` measures it and scrolls by `window.scrollBy`.
    const measure = Element.prototype.getBoundingClientRect;
    const rect = spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
      this: Element
    ) {
      return this.getAttribute(ROW_ATTRIBUTE) === "agents"
        ? new DOMRect(0, 2000, 800, 40)
        : measure.call(this);
    });
    const scrollBy = spyOn(window, "scrollBy").mockImplementation(() => {});
    try {
      useFlags.getState().turn("new-inbox", true);
      mounted.push(renderApp(<InboxPage />, { path: "/?item=agents", client: signedInClient() }));
      await screen.findByRole("status", { name: "Loading your inbox" });
      released.resolve();
      await waitFor(
        () => rowButton("Is the retry fixed?")?.getAttribute("aria-current") === "true"
      );
      await waitFor(() =>
        scrollBy.mock.calls.some(([, down]) => typeof down === "number" && down > 0)
      );
    } finally {
      rect.mockRestore();
      scrollBy.mockRestore();
    }
  });

  test("INB-47 a click on a row's avatar selects the row", async () => {
    at(1440);
    await draw("/");
    await screen.findAllByText("Which release path?");
    const row = screen
      .getAllByText("Is the retry fixed?")[0]
      ?.closest<HTMLElement>('[data-slot="list-row"]');
    await userEvent.click(within(row as HTMLElement).getAllByRole("img")[0] as HTMLElement);
    expect(rowButton("Is the retry fixed?")?.getAttribute("aria-current")).toBe("true");
  });

  test("INB-62 a snooze from the pane keeps its row selected in folded Later while it is out", async () => {
    at(1440);
    // The write stays out for the rest of the test.
    answerRequests(http.put("/api/v1/me/asks/:id/snooze", () => new Promise<Response>(() => {})));
    await draw("/?item=mine");
    await screen.findAllByText("Which release path?");
    const snooze = within(pane() as HTMLElement).getByRole("combobox", { name: /^Snooze/ });
    await userEvent.selectOptions(snooze, "tomorrow");
    expect(fold(/^Later/).getAttribute("aria-expanded")).toBe("false");
    expect(rowButton("Which release path?")?.getAttribute("aria-current")).toBe("true");
    expect(
      within(pane() as HTMLElement).getAllByText("Which release path?").length
    ).toBeGreaterThan(0);
  });

  test("INB-16 a selection on ?group=priority keeps the Priority bands", async () => {
    at(1440);
    await draw("/?group=priority");
    await userEvent.click(rowButton("Is the retry fixed?") as HTMLElement);
    expect(headerOf("Which release path?")?.textContent).toContain("No priority");
    expect(screen.queryByLabelText(/^Needs you/)).toBeNull();
  });

  test("INB-16 on ?group=priority a click on the row the pane picked by itself keeps the Priority bands", async () => {
    at(1440);
    await draw("/?group=priority");
    await waitFor(() => document.querySelectorAll('[aria-current="true"]').length === 1);
    const picked = document.querySelector<HTMLElement>('[aria-current="true"]');
    const moves = addresses.length;
    await userEvent.click(picked as HTMLElement);
    // Upstream writes the same row again, with the entry's state of a reader's pick.
    expect(addresses.length).toBeGreaterThan(moves);
    expect(addresses.at(-1)?.get("group")).toBe("priority");
    expect(screen.queryByLabelText(/^Needs you/)).toBeNull();
  });

  /** The part of each row that takes the focus, in the list's order, and the index of the one the
   *  pane shows. */
  const rowFocus = () => [...document.querySelectorAll<HTMLElement>(ROW_FOCUS)];
  const shown = () => rowFocus().findIndex((row) => row.getAttribute("aria-current") === "true");
  const key = (name: string) => press(appKeymap, name);
  /** The pane at 1440 px, where a step to an issue's ask reads the issue, which stays pending. */
  const wideStepping = () => {
    at(1440);
    holdReads("/api/v1/issues/:key", "/api/v1/issues/:key/comments");
  };

  test("INB-107 INB-109 from 1024 px j and k move the pane's row and the focus stays; the arrows move it only from the list", async () => {
    wideStepping();
    await draw("/");
    await screen.findAllByText("Which release path?");
    await waitFor(() => shown() === 0);
    key("j");
    await waitFor(() => shown() === 1);
    expect(document.activeElement).toBe(document.body);
    key("k");
    await waitFor(() => shown() === 0);
    // With the focus outside the list, the arrows are the browser's.
    key("ArrowDown");
    expect(shown()).toBe(0);
    const first = rowFocus()[0] as HTMLElement;
    settle(() => first.focus());
    key("ArrowDown");
    await waitFor(() => shown() === 1);
    expect(document.activeElement).toBe(first);
    key("ArrowUp");
    await waitFor(() => shown() === 0);
  });

  test("INB-107 INB-118 from inside the pane, Escape and j first bring the focus back to the pane's row", async () => {
    wideStepping();
    await draw("/");
    await screen.findAllByText("Which release path?");
    await waitFor(() => shown() === 0);
    const snooze = () => within(pane() as HTMLElement).getByRole("combobox", { name: /^Snooze/ });
    settle(() => snooze().focus());
    key("Escape");
    expect(document.activeElement).toBe(rowFocus()[0] as HTMLElement);
    settle(() => snooze().focus());
    key("j");
    await waitFor(() => shown() === 1);
    expect(document.activeElement).toBe(rowFocus()[0] as HTMLElement);
  });

  test("INB-112 o follows the pane head's Open page", async () => {
    at(1440);
    await draw("/");
    await screen.findAllByText("Which release path?");
    const openLink = () => pane()?.querySelector<HTMLElement>("[data-inbox-owner]") ?? null;
    await waitFor(() => openLink() !== null);
    const open = openLink() as HTMLElement;
    let followed = 0;
    open.addEventListener("click", (event) => {
      event.preventDefault();
      followed += 1;
    });
    key("o");
    expect(followed).toBe(1);
  });

  test("INB-107 INB-108 INB-109 INB-120 under 1024 px j and k move the focus over the rows only, and Escape leaves the row", async () => {
    setWidth(900);
    await draw("/");
    await screen.findByText("Which release path?");
    // From nothing, j takes the first row, never a group header.
    key("j");
    expect(document.activeElement).toBe(rowFocus()[0] as HTMLElement);
    key("j");
    expect(document.activeElement).toBe(rowFocus()[1] as HTMLElement);
    key("k");
    expect(document.activeElement).toBe(rowFocus()[0] as HTMLElement);
    key("ArrowDown");
    expect(document.activeElement).toBe(rowFocus()[1] as HTMLElement);
    key("Escape");
    expect(document.activeElement).toBe(document.body);
    // With no row focused, the arrows are the browser's.
    key("ArrowDown");
    expect(document.activeElement).toBe(document.body);
  });

  test("INB-109 the arrows read the focus as they are pressed: a focused row taken out of the page leaves them the browser's", async () => {
    setWidth(900);
    await draw("/");
    await screen.findByText("Which release path?");
    key("j");
    const focused = rowFocus()[0] as HTMLElement;
    expect(document.activeElement).toBe(focused);
    // A node taken out of the page fires no focusout, so only a read at the press sees it gone.
    const row = focused.closest('[data-slot="list-row"]') as HTMLElement;
    const parent = row.parentElement as HTMLElement;
    const next = row.nextSibling;
    parent.removeChild(row);
    try {
      expect(key("ArrowDown")).toBe(false);
      expect(document.activeElement).not.toBe(rowFocus()[0]);
    } finally {
      parent.insertBefore(row, next);
    }
  });

  /** The row read in the list's place, below 1024 px. */
  const inPlace = () => screen.queryByRole("region", { name: "Reading pane" });

  test("INB-127 INB-304 under 1024 px no row is selected; a click reads the row in the list's place, and Back to the Inbox list brings the list back with the focus on the row", async () => {
    at(900);
    await draw("/");
    await screen.findByText("Which release path?");
    expect(pane()).toBeNull();
    expect(inPlace()).toBeNull();
    expect(document.querySelectorAll('[aria-current="true"]')).toHaveLength(0);
    await userEvent.click(rowButton("Is the retry fixed?") as HTMLElement);
    const opened = await screen.findByRole("region", { name: "Reading pane" });
    expect(within(opened).getAllByText("Is the retry fixed?").length).toBeGreaterThan(0);
    // The focus rests on upstream's scroller of the row, not on its bar.
    await waitFor(
      () => document.activeElement === within(opened).getByTestId("inbox-pane-scroller")
    );
    expect(screen.queryByRole("heading", { name: "Inbox" })).toBeNull();
    await userEvent.click(within(opened).getByRole("button", { name: "Back to the Inbox list" }));
    await waitFor(() => inPlace() === null);
    expect(document.activeElement).toBe(rowButton("Is the retry fixed?"));
    expect(document.querySelectorAll('[aria-current="true"]')).toHaveLength(0);
  });

  test("INB-16 on ?group=priority, a row read in the list's place under 1024 px keeps ?group=priority", async () => {
    at(900);
    await draw("/?group=priority");
    await screen.findByText("Which release path?");
    await userEvent.click(rowButton("Is the retry fixed?") as HTMLElement);
    await screen.findByRole("region", { name: "Reading pane" });
    expect(addresses.at(-1)?.get("item")).toBeTruthy();
    expect(addresses.at(-1)?.get("group")).toBe("priority");
  });

  test("INB-304 INB-313 in the list's place Escape in a text box first takes the focus out of it, and the next brings the list back", async () => {
    at(900);
    await draw("/");
    await userEvent.click(rowButton("Which release path?") as HTMLElement);
    const opened = await screen.findByRole("region", { name: "Reading pane" });
    const box = (await within(opened).findAllByRole("textbox"))[0] as HTMLElement;
    await userEvent.click(box);
    key("Escape");
    expect(inPlace()).not.toBeNull();
    expect(document.activeElement).not.toBe(box);
    expect(opened.contains(document.activeElement)).toBe(true);
    key("Escape");
    await waitFor(() => inPlace() === null);
  });

  test("INB-348 in the list's place Previous row and Next row move the open row, and are off at the list's ends", async () => {
    at(900);
    // A thread row's view reads its issue; this test reads only the bar.
    holdReads("/api/v1/issues/:key", "/api/v1/issues/:key/comments");
    await draw("/");
    await screen.findByText("Which release path?");
    const rows = [...document.querySelectorAll<HTMLElement>('[data-slot="list-row-content"]')];
    expect(rows.length).toBeGreaterThan(1);
    await userEvent.click(rows[0] as HTMLElement);
    const opened = await screen.findByRole("region", { name: "Reading pane" });
    const previous = within(opened).getByRole("button", { name: "Previous row" });
    const next = within(opened).getByRole("button", { name: "Next row" });
    expect(previous).toBeDisabled();
    expect(next).toBeEnabled();
    for (let step = 1; step < rows.length; step += 1) await userEvent.click(next);
    await waitFor(() => next.hasAttribute("disabled"));
    expect(previous).toBeEnabled();
  });

  test("INB-107 from inside the pane on the last row, j still brings the focus back to the row", async () => {
    wideStepping();
    await draw("/");
    await screen.findAllByText("Which release path?");
    const last = rowFocus().at(-1) as HTMLElement;
    await userEvent.click(last);
    const scroller = await within(pane() as HTMLElement).findByTestId("inbox-pane-scroller");
    settle(() => scroller.focus());
    key("j");
    expect(document.activeElement).toBe(last);
  });

  test("INB-318 in the list's place an answer opens the next row", async () => {
    at(900);
    holdReads("/api/v1/issues/:key", "/api/v1/issues/:key/comments");
    answerRequests(
      http.post("/api/v1/asks/:id/answer", () =>
        json({
          ...ASKS[0],
          answer: { at: "2026-09-11T03:00:00Z", selected: ["Ship"], text: "", user: "reader" },
          state: "answered",
        })
      )
    );
    await draw("/");
    await screen.findByText("Which release path?");
    // The first row is the reader's ask, and the next the unread thread.
    await userEvent.click(rowButton("Which release path?") as HTMLElement);
    const opened = await screen.findByRole("region", { name: "Reading pane" });
    expect(within(opened).queryAllByText("Root")).toHaveLength(0);
    await userEvent.click(await within(opened).findByRole("radio", { name: /^Ship/ }));
    await userEvent.click(within(opened).getByRole("button", { name: "Answer" }));
    // The thread's view reads its issue, which stays pending, so it shows the thread's head.
    await waitFor(
      () => within(inPlace() as HTMLElement).queryAllByText("Which release path?").length === 0
    );
    expect(within(inPlace() as HTMLElement).getAllByText("Root").length).toBeGreaterThan(0);
  });

  /** The reader's Inbox read again, as an event from the server has it read. */
  const readAgain = (client: Awaited<ReturnType<typeof drawAnswered>>["client"]) =>
    act(async () => {
      await client.invalidateQueries();
    });
  const rowLeftLine = () => document.querySelector("[data-inbox-row-left]")?.textContent;
  const share = () =>
    screen
      .getByRole("separator", { name: "Resize the reading pane" })
      .getAttribute("aria-valuenow");

  test("INB-135 from 1024 px the line between the list and the pane moves with the arrows while it has the focus, Enter puts it back, and the browser keeps the share", async () => {
    at(1440);
    await draw("/");
    await screen.findAllByText("Which release path?");
    expect(share()).toBe("60");
    // Away from the line, the arrows are the page's.
    key("ArrowLeft");
    expect(share()).toBe("60");
    settle(() => screen.getByRole("separator").focus());
    key("ArrowLeft");
    await waitFor(() => share() === "62");
    key("ArrowRight");
    key("ArrowRight");
    await waitFor(() => share() === "58");
    key("Enter");
    await waitFor(() => share() === "60");
    for (let press = 0; press < 15; press += 1) key("ArrowLeft");
    await waitFor(() => share() === "80");
    for (const view of mounted.splice(0)) view.unmount();
    await draw("/");
    await screen.findAllByText("Which release path?");
    expect(share()).toBe("80");
  });

  test("INB-117 l moves the focus into the pane beside the list", async () => {
    wideStepping();
    await draw("/");
    const scroller = await within(
      (await screen.findByRole("complementary", { name: "Reading pane" })) as HTMLElement
    ).findByTestId("inbox-pane-scroller");
    key("l");
    expect(document.activeElement).toBe(scroller);
  });

  test("INB-117 under 1024 px l does nothing on the list, and moves the focus into the row read in its place", async () => {
    at(900);
    holdReads("/api/v1/issues/:key", "/api/v1/issues/:key/comments");
    await draw("/");
    await screen.findByText("Which release path?");
    expect(key("l")).toBe(false);
    await userEvent.click(rowButton("Which release path?") as HTMLElement);
    const opened = await screen.findByRole("region", { name: "Reading pane" });
    settle(() => within(opened).getByRole("button", { name: "Back to the Inbox list" }).focus());
    key("l");
    expect(document.activeElement).toBe(within(opened).getByTestId("inbox-pane-scroller"));
  });

  test("INB-318 in the list's place a snooze from the head opens the next row, and says nothing", async () => {
    at(900);
    holdReads("/api/v1/issues/:key", "/api/v1/issues/:key/comments");
    const served = [...ASKS];
    answerRequests(
      http.put("/api/v1/me/asks/:id/snooze", async ({ params, request }) => {
        const { snoozed_until } = (await request.json()) as { snoozed_until: string };
        const at = served.findIndex((row) => row.id === params.id);
        served[at] = { ...(served[at] as InboxRow), snoozed_until };
        return json({ snoozed_until });
      })
    );
    await draw("/", served);
    await screen.findByText("Which release path?");
    await userEvent.click(rowButton("Which release path?") as HTMLElement);
    const opened = await screen.findByRole("region", { name: "Reading pane" });
    const snooze = within(opened).getByRole("combobox", { name: /^Snooze/ });
    await userEvent.selectOptions(snooze, "tomorrow");
    // The next row is the thread, whose view shows its head while its issue's read is held.
    await waitFor(() => within(inPlace() as HTMLElement).queryAllByText("Root").length > 0);
    expect(within(inPlace() as HTMLElement).queryAllByText("Which release path?")).toHaveLength(0);
    expect(rowLeftLine()).toBe("");
  });

  test("INB-318 INB-175 in the list's place under Unassigned, Assign to me opens the next row at the press", async () => {
    at(900);
    holdReads("/api/v1/issues/:key", "/api/v1/issues/:key/comments");
    // The write stays out for the rest of the test.
    answerRequests(http.patch("/api/v1/issues/:key", () => new Promise<Response>(() => {})));
    // Nobody holds them, so the server names nobody they wait on.
    const free = (id: string, question: string, key: string) =>
      ask(id, question, {
        issue: { assignee: null, key, title: `Work on ${key}` },
        issue_key: key,
        waiting_on_person: undefined,
      });
    await draw(
      "/?assignee=unassigned",
      [
        free("free-a", "Who takes the build?", "CORE-5"),
        free("free-b", "Who takes the docs?", "CORE-6"),
      ],
      []
    );
    await screen.findByText("Who takes the build?");
    await userEvent.click(rowButton("Who takes the build?") as HTMLElement);
    const opened = await screen.findByRole("region", { name: "Reading pane" });
    await userEvent.click(
      await within(opened).findByRole("button", { name: "Assign CORE-5 to me" })
    );
    await waitFor(
      () => within(inPlace() as HTMLElement).queryAllByText("Who takes the docs?").length > 0
    );
    expect(within(inPlace() as HTMLElement).queryAllByText("Who takes the build?")).toHaveLength(0);
    expect(rowLeftLine()).toBe("");
  });

  test("INB-319 INB-321 a row read in the list's place that the server drops brings the list back with the line, until the next key", async () => {
    at(900);
    // Read again, the open row's own read is out too, and held.
    holdReads("/api/v1/issues/:key", "/api/v1/issues/:key/comments", "/api/v1/asks/:id");
    const served = [...ASKS];
    const { client } = await drawAnswered("/", {
      inbox: () => served,
      replies: () => [UNREAD_THREAD],
      credentialRequests: () => [],
    });
    await screen.findByText("Is the retry fixed?");
    await userEvent.click(rowButton("Is the retry fixed?") as HTMLElement);
    await screen.findByRole("region", { name: "Reading pane" });
    served.splice(
      served.findIndex((row) => row.id === "agents"),
      1
    );
    await readAgain(client);
    await waitFor(() => inPlace() === null);
    expect(screen.getByRole("heading", { name: "Inbox" })).toBeTruthy();
    expect(screen.queryByText("Is the retry fixed?")).toBeNull();
    expect(rowLeftLine()).toBe("This item left your Inbox.");
    expect(document.querySelector("[data-inbox-row-left]")?.getAttribute("role")).toBe("status");
    // A modifier alone, as at the start of a shortcut, keeps it.
    await userEvent.keyboard("{Shift}");
    expect(rowLeftLine()).toBe("This item left your Inbox.");
    await userEvent.keyboard("j");
    await waitFor(() => rowLeftLine() === "");
  });

  test("INB-319 a row read in the list's place that leaves only the filter brings the list back with no line", async () => {
    at(900);
    // Read again, the open row's own read is out too, and held.
    holdReads("/api/v1/issues/:key", "/api/v1/issues/:key/comments", "/api/v1/asks/:id");
    const served = [...ASKS];
    const { client } = await drawAnswered("/?urgency=high", {
      inbox: () => served,
      replies: () => [UNREAD_THREAD],
      credentialRequests: () => [],
    });
    await screen.findByText("Which release path?");
    await userEvent.click(rowButton("Which release path?") as HTMLElement);
    await screen.findByRole("region", { name: "Reading pane" });
    served[0] = { ...(served[0] as InboxRow), urgency: "low" };
    await readAgain(client);
    await waitFor(() => inPlace() === null);
    expect(rowLeftLine()).toBe("");
  });
});

describe("the search box", () => {
  const box = () => screen.getByRole("searchbox", { name: "Search asks" });
  /** `key` pressed in the search box, which takes it from the browser. */
  const pressInBox = (key: string) => {
    expect(press(appKeymap, key, {}, box())).toBe(true);
  };
  // The pane beside the list reads its issue's subscribers, and there are none.
  beforeEach(() => answerReads(["/api/v1/issues/:key/subscribers"], () => json([])));

  test("INB-67 the search box sits in the header, says its cap, and narrows the list as the reader types", async () => {
    await draw("/");
    expect(box().getAttribute("placeholder")).toBe("Issue, title, question or author");
    expect(box().getAttribute("title")).toBe("At most 1000 characters");
    expect(box().closest('[data-slot="view-header"]')).not.toBeNull();
    // `/` finds this box.
    settle(() => {
      expect(focusSearchBox()).toBe(true);
    });
    expect(document.activeElement).toBe(box());
    await userEvent.click(box());
    await userEvent.keyboard("retry");
    await waitFor(() => document.querySelector('[data-inbox-row="mine"]') === null);
    expect(document.querySelector('[data-inbox-row="agents"]')).not.toBeNull();
    expect(typed()).toBe("retry");
  });

  test("INB-67 the search box keeps the focus while the window crosses 768 px", async () => {
    setWidth(900);
    await draw("/");
    const typing = box();
    await userEvent.click(typing);
    for (const width of [390, 900]) {
      // The header moves the box with CSS alone, so the same box keeps the focus.
      act(() => setWidth(width));
      await act(() => new Promise((done) => setTimeout(done, 0)));
      expect(box()).toBe(typing);
      expect(document.activeElement).toBe(typing);
    }
  });

  test("INB-71 a key that leaves the capped text as it was writes nothing to the address", async () => {
    await draw("/");
    await userEvent.click(box());
    await userEvent.paste("a".repeat(1001));
    await waitFor(() => typed().length === 1000);
    const moves = addresses.length;
    await userEvent.keyboard("b");
    expect(addresses.length).toBe(moves);
    expect(box()).toHaveProperty("value", "a".repeat(1000));
  });

  test("INB-124 Escape in the box first clears its text, then moves the focus back to the row the pane reads", async () => {
    await draw("/");
    await userEvent.click(box());
    await userEvent.keyboard("retry");
    await waitFor(() => typed() === "retry");
    pressInBox("Escape");
    await waitFor(() => typed() === "");
    expect(document.activeElement).toBe(box());
    pressInBox("Escape");
    // The search left one row, which the pane then read; it reads it still.
    expect(document.activeElement).toBe(document.querySelector('[data-inbox-row="agents"]'));
    expect(document.activeElement?.getAttribute("aria-current")).toBe("true");
  });

  test("INB-124 under 1024 px, where no row is read, Escape in an empty box moves the focus to the first row", async () => {
    setWidth(900);
    await draw("/");
    await userEvent.click(box());
    pressInBox("Escape");
    expect(document.activeElement).toBe(document.querySelector(ROW_FOCUS));
    expect(document.activeElement).not.toBeNull();
  });

  test("INB-338 the search narrows only the rows: the credential requests and Blocked on you stay", async () => {
    await draw("/", ASKS, [], [PENDING_CREDENTIAL_REQUEST]);
    await screen.findByRole("heading", { name: "Credential requests" });
    await screen.findByText(/^Blocked on you: 2 items/);
    await userEvent.click(box());
    await userEvent.keyboard("matches no row");
    await waitFor(() => document.querySelector("[data-inbox-row]") === null);
    expect(screen.getByRole("heading", { name: "Credential requests" })).toBeTruthy();
    expect(screen.getByText(/^Blocked on you: 2 items/)).toBeTruthy();
  });
});
