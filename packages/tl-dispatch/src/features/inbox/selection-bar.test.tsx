import { describe, expect, test } from "bun:test";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { BULK_SNOOZE_CHOICES } from "@/data/inbox/bulk";
import { ROW_FOCUS } from "@/parts/list";
import { useFlags } from "@/stores/flags";
import { ApiError } from "@/upstream/api";
import type { InboxRow, MyReplyRow } from "@/upstream/contract";
import { appKeymap } from "@/upstream/keys";
import { appTree, StatusCorner } from "../../../tests/app";
import { INBOX_ASKS, INBOX_READS, inboxReads, UNREAD_THREAD } from "../../../tests/inbox";
import { press } from "../../../tests/keymap";
import { mount } from "../../../tests/mount";
import { answerReads, json, waitFor } from "../../../tests/network";
import { settle, sleep } from "../../../tests/react";
import { openToasts, toastLines } from "../../../tests/toasts";
import { answerRoute, replyRow } from "../../../tests/upstream";
import { setWidth } from "../../../tests/viewport";
import { signedInClient } from "../../../tests/writes";
import { InboxPage } from "./page";

const OTHER_THREAD = replyRow("0b7d5a52-6f10-4c39-9d7e-3a2f1c0000c2", {
  subject: "Deploy notes",
  unread_count: 1,
});
const ASK = INBOX_ASKS.withOptions;
const OTHER: InboxRow = { ...INBOX_ASKS.oneChoice };
const refusal = () => new ApiError(403, { code: "FORBIDDEN", error: "not yours" });
const THREADS: MyReplyRow[] = [UNREAD_THREAD, OTHER_THREAD];
const threadId = (thread: MyReplyRow) => `reply:${thread.thread_id}`;
/** A route's answer, called with the request's `*` segments, its body and its bounds. */
type Answer = (...args: unknown[]) => Promise<unknown>;

/** The Inbox at 900 px, with no pane beside the list, and the status corner's toasts. */
async function draw({
  width = 900,
  asks = [ASK],
  threads = THREADS,
  path = "/",
}: {
  width?: number;
  asks?: InboxRow[];
  threads?: MyReplyRow[];
  path?: string;
} = {}) {
  setWidth(width);
  answerReads(INBOX_READS, inboxReads({ inbox: () => asks, replies: () => threads }));
  answerReads(["/api/v1/credentials/capabilities"], () => json({ machine_code_page: false }));
  answerReads(["/api/v1/issues/:key/subscribers"], () => json([]));
  answerReads(["/api/v1/me/agents/state"], () => json({}));
  const client = signedInClient();
  useFlags.getState().turn("new-inbox", true);
  mount(
    appTree(
      <>
        <InboxPage />
        <StatusCorner />
      </>,
      { path, client }
    )
  );
  await screen.findByRole("heading", { name: "Inbox" });
  await waitFor(() => client.isFetching() === 0);
  await waitFor(() => screen.queryByRole("status", { name: "Loading your inbox" }) === null);
}

/** The list's row whose line reads `line`. */
const listRow = (line: string) =>
  [...document.querySelectorAll<HTMLElement>('[data-slot="list-row"]')].find(
    (each) => each.textContent?.includes(line) === true
  );
const row = (line: string) => listRow(line)?.querySelector<HTMLElement>(ROW_FOCUS) ?? null;
const box = (line: string) =>
  listRow(line)?.querySelector<HTMLElement>('[aria-label^="Select "]') ?? null;
const marked = (line: string) => listRow(line)?.hasAttribute("data-selected") === true;
const bar = () => document.querySelector<HTMLElement>('[data-slot="selection-bar"]');
const barCount = () => bar()?.getAttribute("aria-label") ?? null;
const picker = () => document.querySelector<HTMLElement>("[data-inbox-bulk-snooze]");
const menu = () => document.querySelector('[data-slot="dropdown-menu-content"]');
const barButton = (name: string) =>
  [...(bar()?.querySelectorAll("button") ?? [])].find((each) => each.textContent?.includes(name));

async function pressKey(key: string, init: KeyboardEventInit = {}): Promise<boolean> {
  const pressed = press(appKeymap, key, init);
  await settle(async () => {});
  return pressed;
}

async function click(element: HTMLElement | null | undefined) {
  await settle(async () => element?.click());
}

/** Marks the rows whose lines read `lines` and picks the bar's first Snooze choice. */
async function pick(...lines: string[]) {
  for (const line of lines) await click(box(line));
  await userEvent.click(picker() as HTMLElement);
  await userEvent.click(screen.getAllByRole("menuitem")[0] as HTMLElement);
}

describe("marks", () => {
  test("INB-97 INB-312 a row's box marks it without opening it, and the bar counts it", async () => {
    await draw();
    await click(box(ASK.question));
    expect(marked(ASK.question)).toBe(true);
    expect(barCount()).toBe("1 selected");
    // Opened, the row would be current and read in the list's place.
    expect(document.querySelector('[aria-current="true"]')).toBeNull();
    expect(row(ASK.question)?.closest("[hidden]")).toBeNull();
  });

  test("INB-114 x marks the focused row and x again unmarks it, which takes the bar away", async () => {
    await draw();
    act(() => row(UNREAD_THREAD.subject)?.focus());
    expect(await pressKey("x")).toBe(true);
    expect(marked(UNREAD_THREAD.subject)).toBe(true);
    expect(barCount()).toBe("1 selected");
    expect(await pressKey("x")).toBe(true);
    expect(marked(UNREAD_THREAD.subject)).toBe(false);
    expect(bar()).toBeNull();
  });

  test("INB-97 Shift+ArrowDown marks the focused row and the next, and moves the focus there", async () => {
    await draw();
    const rows = [...document.querySelectorAll<HTMLElement>(ROW_FOCUS)];
    act(() => rows[0]?.focus());
    expect(await pressKey("ArrowDown", { shiftKey: true })).toBe(true);
    expect(document.activeElement).toBe(rows[1] ?? null);
    expect(barCount()).toBe("2 selected");
    expect(await pressKey("ArrowUp", { shiftKey: true })).toBe(true);
    expect(document.activeElement).toBe(rows[0] ?? null);
    expect(barCount()).toBe("2 selected");
    // At the list's end there is no next row, and the key stays the browser's.
    act(() => rows.at(-1)?.focus());
    expect(await pressKey("ArrowDown", { shiftKey: true })).toBe(false);
    expect(barCount()).toBe("2 selected");
  });

  test("INB-102 $mod+a marks every row, and Select all then leaves the bar", async () => {
    await draw();
    act(() => row(ASK.question)?.focus());
    expect(await pressKey("a", { ctrlKey: true, code: "KeyA" })).toBe(true);
    expect(barCount()).toBe("3 selected");
    expect(barButton("Select all")).toBeUndefined();
    expect(await pressKey("a", { ctrlKey: true, code: "KeyA" })).toBe(false);
  });

  test("INB-102 control: in the reading pane, $mod+a stays the browser's", async () => {
    await draw({ width: 1440 });
    await waitFor(() => document.querySelector("[data-inbox-snooze]") !== null);
    act(() => document.querySelector<HTMLElement>("[data-inbox-snooze]")?.focus());
    expect(await pressKey("a", { ctrlKey: true, code: "KeyA" })).toBe(false);
    expect(bar()).toBeNull();
    await sleep(700);
  });

  test("control: with no mark, no bar shows and x on no row stays the browser's", async () => {
    await draw();
    expect(bar()).toBeNull();
    expect(await pressKey("x")).toBe(false);
  });
});

describe("Escape and Clear", () => {
  test("INB-120 INB-122 Escape goes back to the row, leaves it, then clears the marks", async () => {
    await draw();
    await click(box(ASK.question));
    act(() => box(ASK.question)?.focus());
    expect(await pressKey("Escape")).toBe(true);
    expect(document.activeElement).toBe(row(ASK.question));
    expect(await pressKey("Escape")).toBe(true);
    expect(document.activeElement).toBe(document.body);
    expect(barCount()).toBe("1 selected");
    expect(await pressKey("Escape")).toBe(true);
    expect(bar()).toBeNull();
    expect(await pressKey("Escape")).toBe(false);
  });

  test("INB-105 the bar's Clear selection clears the marks, whatever has the focus", async () => {
    await draw();
    await click(box(ASK.question));
    await click(box(UNREAD_THREAD.subject));
    expect(barCount()).toBe("2 selected");
    // A browser that does not focus a pressed button leaves the focus on the row.
    act(() => row(ASK.question)?.focus());
    await click(barButton("Clear selection"));
    expect(bar()).toBeNull();
    expect(marked(ASK.question)).toBe(false);
    expect(document.activeElement).toBe(row(ASK.question));
  });

  test("INB-122 control: Escape in the search box clears its text and keeps the marks", async () => {
    await draw();
    await click(box(ASK.question));
    const search = screen.getByRole("searchbox", { name: "Search asks" });
    await userEvent.click(search);
    await userEvent.keyboard("release");
    expect(press(appKeymap, "Escape", {}, search)).toBe(true);
    await settle(async () => {});
    expect((search as HTMLInputElement).value).toBe("");
    expect(barCount()).toBe("1 selected");
  });
});

describe("the bulk writes", () => {
  test("INB-103 e dismisses the marked threads in one press, and the marks clear", async () => {
    const dismissed = answerRoute<Answer>("POST", "/api/v1/me/inbox/dismiss");
    dismissed.mockResolvedValue({ dismissed: 2 } as never);
    await draw();
    await click(box(UNREAD_THREAD.subject));
    await click(box(OTHER_THREAD.subject));
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    expect(await pressKey("e")).toBe(true);
    await waitFor(() => dismissed.mock.calls.length === 1);
    const body = dismissed.mock.calls[0]?.[0] as { threads: string[] };
    expect([...body.threads].sort()).toEqual(
      [threadId(UNREAD_THREAD), threadId(OTHER_THREAD)].sort()
    );
    await waitFor(() => bar() === null);
  });

  test("control: with only an ask marked, e and the bar's Dismiss are off", async () => {
    const dismissed = answerRoute<Answer>("POST", "/api/v1/me/inbox/dismiss");
    await draw();
    await click(box(ASK.question));
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    expect(await pressKey("e")).toBe(false);
    expect(barButton("Dismiss")?.hasAttribute("disabled")).toBe(true);
    expect(dismissed.mock.calls.length).toBe(0);
  });

  test("u marks each marked thread read; one refusal shows one toast whose Retry sends only it", async () => {
    const reads = answerRoute<Answer>("PUT", "/api/v1/me/threads/*/read");
    reads.mockImplementation(async (thread: unknown) => {
      if (thread === OTHER_THREAD.thread_id) {
        throw refusal();
      }
      return undefined;
    });
    await draw();
    await click(box(UNREAD_THREAD.subject));
    await click(box(OTHER_THREAD.subject));
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    expect(await pressKey("u")).toBe(true);
    await waitFor(() => toastLines().length === 1);
    expect(reads.mock.calls.map((call) => call[0]).sort()).toEqual(
      [UNREAD_THREAD.thread_id, OTHER_THREAD.thread_id].sort()
    );
    expect(openToasts()).toEqual([
      { line: "Couldn't mark 1 of 2 threads read", tooltip: "not yours", action: "Retry" },
    ]);
    await pressKey("Z", { shiftKey: true });
    await waitFor(() => reads.mock.calls.length === 3);
    expect(reads.mock.calls[2]?.[0]).toBe(OTHER_THREAD.thread_id);
  });

  test("a thread in two presses at once ends both, each with its toast", async () => {
    const reads = answerRoute<Answer>("PUT", "/api/v1/me/threads/*/read");
    const refuse: (() => void)[] = [];
    reads.mockImplementation(
      () => new Promise((_, reject) => refuse.push(() => reject(refusal())))
    );
    await draw();
    await click(box(UNREAD_THREAD.subject));
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    await pressKey("u");
    await pressKey("u");
    await waitFor(() => refuse.length === 2);
    await settle(async () => {
      for (const each of refuse) each();
    });
    await waitFor(() => toastLines().length === 2);
    expect(toastLines()).toEqual([
      "Couldn't mark 1 of 1 thread read",
      "Couldn't mark 1 of 1 thread read",
    ]);
  });

  test("INB-116 INB-121 h focuses the bulk picker, and Escape there goes back to the row", async () => {
    await draw();
    act(() => row(ASK.question)?.focus());
    await pressKey("x");
    expect(await pressKey("h")).toBe(true);
    expect(document.activeElement).toBe(picker());
    // The focused picker opens its key's tooltip after its delay.
    await sleep(700);
    expect(await pressKey("Escape")).toBe(true);
    expect(document.activeElement).toBe(row(ASK.question));
    expect(barCount()).toBe("1 selected");
    await sleep(700);
  });

  test("INB-100 a pick snoozes every marked ask until the choice's moment", async () => {
    const snoozed = answerRoute<Answer>("PUT", "/api/v1/me/asks/*/snooze");
    snoozed.mockResolvedValue({} as never);
    await draw({ asks: [ASK, OTHER] });
    await click(box(ASK.question));
    await click(box(OTHER.question));
    await userEvent.click(picker() as HTMLElement);
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(
      BULK_SNOOZE_CHOICES.map((choice) => choice.label)
    );
    await userEvent.click(screen.getAllByRole("menuitem")[0] as HTMLElement);
    await waitFor(() => snoozed.mock.calls.length === 2);
    expect(snoozed.mock.calls.map((call) => call[0]).sort()).toEqual([ASK.id, OTHER.id].sort());
    await waitFor(() => bar() === null);
  });

  test("INB-121 INB-122 Escape in the open Snooze menu closes it only, then goes back to the row of h", async () => {
    await draw();
    await click(box(ASK.question));
    // Not the list's first row, which is where Escape goes without one to go back to.
    act(() => row(OTHER_THREAD.subject)?.focus());
    await pressKey("h");
    await userEvent.keyboard("{Enter}");
    await waitFor(() => menu() !== null);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => menu() === null);
    expect(barCount()).toBe("1 selected");
    expect(document.activeElement).toBe(picker());
    await sleep(700);
    expect(await pressKey("Escape")).toBe(true);
    expect(document.activeElement).toBe(row(OTHER_THREAD.subject));
    await sleep(700);
  });

  test("control: with only threads marked, h stays the browser's and Snooze's presets are off", async () => {
    await draw();
    await click(box(UNREAD_THREAD.subject));
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    expect(await pressKey("h")).toBe(false);
    await userEvent.click(picker() as HTMLElement);
    for (const item of screen.getAllByRole("menuitem")) {
      expect(item.getAttribute("aria-disabled")).toBe("true");
    }
    await userEvent.keyboard("{Escape}");
    await sleep(700);
  });

  test("a bulk Mark read that Dispatch takes whole shows no toast", async () => {
    const reads = answerRoute<Answer>("PUT", "/api/v1/me/threads/*/read");
    reads.mockResolvedValue(undefined as never);
    await draw();
    await click(box(UNREAD_THREAD.subject));
    await click(box(OTHER_THREAD.subject));
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    await pressKey("u");
    await waitFor(() => reads.mock.calls.length === 2);
    await settle(async () => {});
    expect(toastLines()).toEqual([]);
  });

  test("INB-100 a second pick while a bulk snooze is out sends nothing", async () => {
    const snoozed = answerRoute<Answer>("PUT", "/api/v1/me/asks/*/snooze");
    snoozed.mockImplementation(() => new Promise<never>(() => {}));
    await draw();
    await click(box(ASK.question));
    await userEvent.click(picker() as HTMLElement);
    await userEvent.click(screen.getAllByRole("menuitem")[0] as HTMLElement);
    await waitFor(() => snoozed.mock.calls.length === 1);
    expect(bar()?.textContent).toContain("Snoozing 1…");
    await userEvent.click(picker() as HTMLElement);
    for (const item of screen.getAllByRole("menuitem")) {
      expect(item.getAttribute("aria-disabled")).toBe("true");
    }
    await userEvent.click(screen.getAllByRole("menuitem")[1] as HTMLElement);
    await settle(async () => {});
    expect(snoozed.mock.calls.length).toBe(1);
    await userEvent.keyboard("{Escape}");
    await sleep(700);
  });
});

describe("the bulk Undo", () => {
  /** Marks both threads with no row focused. */
  async function markThreads() {
    await click(box(UNREAD_THREAD.subject));
    await click(box(OTHER_THREAD.subject));
    act(() => (document.activeElement as HTMLElement | null)?.blur());
  }

  test("INB-331 a bulk dismiss's toast counts the threads Dispatch took, and Shift+Z sends them back without marking them", async () => {
    const dismissed = answerRoute<Answer>("POST", "/api/v1/me/inbox/dismiss");
    dismissed.mockResolvedValue({ dismissed: 1 } as never);
    await draw();
    await markThreads();
    await pressKey("e");
    await waitFor(() => toastLines().length === 1);
    expect(openToasts()).toEqual([{ line: "Dismissed 1", tooltip: undefined, action: "Undo" }]);
    await pressKey("Z", { shiftKey: true });
    await waitFor(() => dismissed.mock.calls.length === 2);
    const back = dismissed.mock.calls[1]?.[0] as { restore?: boolean; threads: string[] };
    expect(back.restore).toBe(true);
    expect([...back.threads].sort()).toEqual(
      [threadId(UNREAD_THREAD), threadId(OTHER_THREAD)].sort()
    );
    await settle(async () => {});
    expect(bar()).toBe(null);
  });

  test("INB-331 a bulk dismiss Dispatch made with no answer counts the threads the press sent", async () => {
    const dismissed = answerRoute<Answer>("POST", "/api/v1/me/inbox/dismiss");
    dismissed.mockResolvedValue(undefined as never);
    await draw();
    await markThreads();
    await pressKey("e");
    await waitFor(() => toastLines().length === 1);
    expect(toastLines()).toEqual(["Dismissed 2"]);
  });

  test("INB-332 an Undo's writes go out one at a time, each once the one before it ends", async () => {
    const snoozed = answerRoute<Answer>("PUT", "/api/v1/me/asks/*/snooze");
    snoozed.mockResolvedValue({} as never);
    let answerFirst: () => void = () => {};
    const unsnoozed = answerRoute<Answer>("DELETE", "/api/v1/me/asks/*/snooze");
    unsnoozed.mockImplementation((id: unknown) =>
      id === ASK.id
        ? new Promise((resolve) => {
            answerFirst = () => resolve(undefined);
          })
        : Promise.resolve(undefined)
    );
    await draw({ asks: [ASK, OTHER] });
    await pick(ASK.question, OTHER.question);
    await waitFor(() => toastLines().includes("Snoozed 2"));
    await pressKey("Z", { shiftKey: true });
    await waitFor(() => unsnoozed.mock.calls.length === 1);
    await settle(async () => {});
    expect(unsnoozed.mock.calls.length).toBe(1);
    await settle(async () => answerFirst());
    await waitFor(() => unsnoozed.mock.calls.length === 2);
    expect(unsnoozed.mock.calls.map((call) => call[0])).toEqual([ASK.id, OTHER.id]);
    await userEvent.keyboard("{Escape}");
    await sleep(700);
  });

  test("INB-332 an Undo write still queued does not go out once the reader snoozes its ask again", async () => {
    const snoozed = answerRoute<Answer>("PUT", "/api/v1/me/asks/*/snooze");
    // The second pick stays out, so the list keeps the moment it set.
    snoozed.mockImplementation(() =>
      snoozed.mock.calls.length > 2 ? new Promise<never>(() => {}) : Promise.resolve({})
    );
    let answerFirst: () => void = () => {};
    const unsnoozed = answerRoute<Answer>("DELETE", "/api/v1/me/asks/*/snooze");
    unsnoozed.mockImplementation(
      () =>
        new Promise((resolve) => {
          answerFirst = () => resolve(undefined);
        })
    );
    await draw({ asks: [ASK, OTHER] });
    await pick(ASK.question, OTHER.question);
    await waitFor(() => toastLines().includes("Snoozed 2"));
    await pressKey("Z", { shiftKey: true });
    await waitFor(() => unsnoozed.mock.calls.length === 1);
    await pick(OTHER.question);
    await waitFor(() => snoozed.mock.calls.length === 3);
    await settle(async () => answerFirst());
    await settle(async () => {});
    await sleep(50);
    expect(unsnoozed.mock.calls.map((call) => call[0])).toEqual([ASK.id]);
    await userEvent.keyboard("{Escape}");
    await sleep(700);
  });

  test("INB-333 a bulk dismiss that Dispatch took for no row shows no toast", async () => {
    const dismissed = answerRoute<Answer>("POST", "/api/v1/me/inbox/dismiss");
    dismissed.mockResolvedValue({ dismissed: 0 } as never);
    await draw();
    await markThreads();
    await pressKey("e");
    await waitFor(() => dismissed.mock.calls.length === 1);
    await settle(async () => {});
    expect(toastLines()).toEqual([]);
  });

  test("INB-333 a refused Undo of a bulk dismiss shows in a toast, not on the line above the list", async () => {
    const dismissed = answerRoute<Answer>("POST", "/api/v1/me/inbox/dismiss");
    dismissed.mockImplementation(async (body: unknown) => {
      if ((body as { restore?: boolean }).restore === true) throw refusal();
      return { dismissed: 2 };
    });
    await draw();
    await markThreads();
    await pressKey("e");
    await waitFor(() => toastLines().includes("Dismissed 2"));
    await pressKey("Z", { shiftKey: true });
    await waitFor(() => openToasts().some(({ action }) => action === "Retry"));
    expect(document.querySelector("[data-inbox-dismiss-refused]")).toBe(null);
  });

  test("INB-332 a pick's toast counts the asks Dispatch took, and Undo brings back only those", async () => {
    const snoozed = answerRoute<Answer>("PUT", "/api/v1/me/asks/*/snooze");
    snoozed.mockImplementation(async (id: unknown) => {
      if (id === OTHER.id) throw refusal();
      return {};
    });
    const unsnoozed = answerRoute<Answer>("DELETE", "/api/v1/me/asks/*/snooze");
    unsnoozed.mockResolvedValue(undefined as never);
    await draw({ asks: [ASK, OTHER] });
    await pick(ASK.question, OTHER.question);
    await waitFor(() => toastLines().includes("Snoozed 1"));
    await pressKey("Z", { shiftKey: true });
    await waitFor(() => unsnoozed.mock.calls.length === 1);
    expect(unsnoozed.mock.calls[0]?.[0]).toBe(ASK.id);
    await settle(async () => {});
    expect(unsnoozed.mock.calls.length).toBe(1);
    expect(snoozed.mock.calls.length).toBe(2);
    await userEvent.keyboard("{Escape}");
    await sleep(700);
  });

  test("INB-332 Undo snoozes an ask until its earlier moment again while that is to come, else un-snoozes it", async () => {
    const past: InboxRow = { ...INBOX_ASKS.severalChoices, snoozed_until: "2020-01-07T09:00:00Z" };
    const snoozed = answerRoute<Answer>("PUT", "/api/v1/me/asks/*/snooze");
    snoozed.mockResolvedValue({} as never);
    const unsnoozed = answerRoute<Answer>("DELETE", "/api/v1/me/asks/*/snooze");
    unsnoozed.mockResolvedValue(undefined as never);
    const SNOOZED: InboxRow = { ...OTHER, snoozed_until: "2030-01-07T09:00:00Z" };
    await draw({ asks: [ASK, SNOOZED, past] });
    // Later, which holds the snoozed ask, starts folded.
    await userEvent.click(screen.getByRole("button", { name: /^Later/ }));
    await pick(ASK.question, SNOOZED.question, past.question);
    await waitFor(() => toastLines().includes("Snoozed 3"));
    await pressKey("Z", { shiftKey: true });
    await waitFor(() => snoozed.mock.calls.length === 4 && unsnoozed.mock.calls.length === 2);
    expect(unsnoozed.mock.calls.map((call) => call[0]).sort()).toEqual([ASK.id, past.id].sort());
    expect(snoozed.mock.calls[3]?.slice(0, 2)).toEqual([
      SNOOZED.id,
      { snoozed_until: SNOOZED.snoozed_until },
    ]);
    await userEvent.keyboard("{Escape}");
    await sleep(700);
  });

  test("INB-333 a failed Undo of a pick shows one toast, whose Retry sends only the writes that failed", async () => {
    const snoozed = answerRoute<Answer>("PUT", "/api/v1/me/asks/*/snooze");
    snoozed.mockResolvedValue({} as never);
    const unsnoozed = answerRoute<Answer>("DELETE", "/api/v1/me/asks/*/snooze");
    unsnoozed.mockImplementation(async (id: unknown) => {
      if (id === OTHER.id) throw refusal();
      return undefined;
    });
    await draw({ asks: [ASK, OTHER] });
    await pick(ASK.question, OTHER.question);
    await waitFor(() => toastLines().includes("Snoozed 2"));
    await pressKey("Z", { shiftKey: true });
    await waitFor(() => toastLines().includes("Couldn't undo the snooze of 1 of 2 asks"));
    expect(openToasts().find(({ action }) => action === "Retry")?.tooltip).toBe("not yours");
    await pressKey("Z", { shiftKey: true });
    await waitFor(() => unsnoozed.mock.calls.length === 3);
    await settle(async () => {});
    expect(unsnoozed.mock.calls.length).toBe(3);
    expect(unsnoozed.mock.calls[2]?.[0]).toBe(OTHER.id);
    await userEvent.keyboard("{Escape}");
    await sleep(700);
  });
});

describe("what the marks follow", () => {
  test("INB-98 a mark on a row in a folded band stays, is not counted, and counts again when the band opens", async () => {
    const snoozed: InboxRow = { ...OTHER, snoozed_until: "2030-01-07T09:00:00Z" };
    await draw({ asks: [ASK, snoozed] });
    const later = () => screen.getByRole("button", { name: /^Later/ });
    await userEvent.click(later());
    await click(box(ASK.question));
    await click(box(snoozed.question));
    expect(barCount()).toBe("2 selected");
    await userEvent.click(later());
    await waitFor(() => barCount() === "1 selected");
    await userEvent.click(later());
    await waitFor(() => barCount() === "2 selected");
    expect(marked(snoozed.question)).toBe(true);
  });

  test("INB-101 a bulk snooze keeps the asks Dispatch refused marked, lets the others go, and says why on the bar", async () => {
    const snoozed = answerRoute<Answer>("PUT", "/api/v1/me/asks/*/snooze");
    snoozed.mockImplementation(async (id: unknown) => {
      if (id === OTHER.id) throw refusal();
      return {};
    });
    await draw({ asks: [ASK, OTHER] });
    await pick(ASK.question, OTHER.question);
    await waitFor(
      () => bar()?.textContent?.includes("Could not snooze 1 of 2: not yours") === true
    );
    expect(marked(OTHER.question)).toBe(true);
    expect(marked(ASK.question)).toBe(false);
    expect(barCount()).toBe("1 selected");
    await userEvent.keyboard("{Escape}");
    await sleep(700);
  });

  test("INB-342 a marked row the search hides leaves the bar's count, and comes back marked when the search shows it", async () => {
    await draw({ asks: [ASK, OTHER] });
    await click(box(ASK.question));
    await click(box(OTHER.question));
    expect(barCount()).toBe("2 selected");
    const search = screen.getByRole("searchbox", { name: "Search asks" });
    await userEvent.click(search);
    await userEvent.keyboard("canary");
    await waitFor(() => listRow(ASK.question) === undefined);
    await waitFor(() => barCount() === "1 selected");
    await userEvent.clear(search);
    await waitFor(() => barCount() === "2 selected");
    expect(marked(ASK.question)).toBe(true);
  });

  test("INB-106 the bar stays while its snooze is out, after the snooze emptied the view, and shows that snooze's refusal", async () => {
    let refuse: (error: Error) => void = () => {};
    const snoozed = answerRoute<Answer>("PUT", "/api/v1/me/asks/*/snooze");
    snoozed.mockImplementation((id: unknown) =>
      id === OTHER.id
        ? new Promise((_, reject) => {
            refuse = reject;
          })
        : Promise.resolve({})
    );
    // Needs you lists no snoozed ask, so the pick takes every row out of it.
    await draw({ asks: [ASK, OTHER], threads: [], path: "/?section=needs-you" });
    await pick(ASK.question, OTHER.question);
    await waitFor(() => listRow(OTHER.question) === undefined);
    expect(listRow(ASK.question)).toBe(undefined);
    expect(bar()?.textContent).toContain("Snoozing 2…");
    await settle(async () => refuse(refusal()));
    await waitFor(() => bar()?.textContent?.includes("Could not snooze 1 of 2") === true);
    await userEvent.keyboard("{Escape}");
    await sleep(700);
  });

  test("INB-312 below 1024 px the list's keys do nothing while a row is read in its place, nor act on its marks", async () => {
    const dismissed = answerRoute<Answer>("POST", "/api/v1/me/inbox/dismiss");
    dismissed.mockResolvedValue({ dismissed: 1 } as never);
    await draw();
    await click(box(UNREAD_THREAD.subject));
    await click(row(ASK.question));
    await waitFor(() => screen.queryByRole("button", { name: "Back to the Inbox list" }) !== null);
    // Outside the reading view, where $mod+a is the browser's anyway.
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    expect(await pressKey("x")).toBe(false);
    expect(await pressKey("ArrowDown", { shiftKey: true })).toBe(false);
    expect(await pressKey("ArrowUp", { shiftKey: true })).toBe(false);
    expect(await pressKey("a", { ctrlKey: true })).toBe(false);
    expect(await pressKey("a", { metaKey: true })).toBe(false);
    // `e` is the row's own key here, and an ask has no Dismiss.
    expect(await pressKey("e")).toBe(false);
    expect(dismissed.mock.calls.length).toBe(0);
  });

  test("INB-343 a late bulk-snooze refusal marks again only the ask it refused, also after Clear", async () => {
    let refuse: (error: Error) => void = () => {};
    const snoozed = answerRoute<Answer>("PUT", "/api/v1/me/asks/*/snooze");
    snoozed.mockImplementation((id: unknown) =>
      id === OTHER.id
        ? new Promise((_, reject) => {
            refuse = reject;
          })
        : Promise.resolve({})
    );
    await draw({ asks: [ASK, OTHER] });
    await pick(ASK.question, OTHER.question);
    await waitFor(() => snoozed.mock.calls.length === 2);
    await settle(async () => {});
    await click(barButton("Clear"));
    await settle(async () => refuse(refusal()));
    await waitFor(() => marked(OTHER.question));
    expect(barCount()).toBe("1 selected");
    expect(marked(ASK.question)).toBe(false);
    await userEvent.keyboard("{Escape}");
    await sleep(700);
  });
});
