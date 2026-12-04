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
const THREADS: MyReplyRow[] = [UNREAD_THREAD, OTHER_THREAD];
const threadId = (thread: MyReplyRow) => `reply:${thread.thread_id}`;
/** A route's answer, called with the request's `*` segments, its body and its bounds. */
type Answer = (...args: unknown[]) => Promise<unknown>;

/** The Inbox at 900 px, with no pane beside the list, and the status corner's toasts. */
async function draw({
  width = 900,
  asks = [ASK],
  replies = () => THREADS,
}: {
  width?: number;
  asks?: InboxRow[];
  replies?: () => MyReplyRow[];
} = {}) {
  setWidth(width);
  answerReads(INBOX_READS, inboxReads({ inbox: () => asks, replies }));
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
      { path: "/", client }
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
        throw new ApiError(403, { code: "FORBIDDEN", error: "not yours" });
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
      () =>
        new Promise((_, reject) =>
          refuse.push(() => reject(new ApiError(403, { code: "FORBIDDEN", error: "not yours" })))
        )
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
    const other: InboxRow = { ...INBOX_ASKS.oneChoice };
    await draw({ asks: [ASK, other] });
    await click(box(ASK.question));
    await click(box(other.question));
    await userEvent.click(picker() as HTMLElement);
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(
      BULK_SNOOZE_CHOICES.map((choice) => choice.label)
    );
    await userEvent.click(screen.getAllByRole("menuitem")[0] as HTMLElement);
    await waitFor(() => snoozed.mock.calls.length === 2);
    expect(snoozed.mock.calls.map((call) => call[0]).sort()).toEqual([ASK.id, other.id].sort());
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

  test("a bulk Mark read that Dispatch takes whole shows no toast and reads the replies once", async () => {
    const reads = answerRoute<Answer>("PUT", "/api/v1/me/threads/*/read");
    reads.mockResolvedValue(undefined as never);
    let repliesRead = 0;
    await draw({
      replies: () => {
        repliesRead += 1;
        return THREADS;
      },
    });
    await click(box(UNREAD_THREAD.subject));
    await click(box(OTHER_THREAD.subject));
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    const before = repliesRead;
    await pressKey("u");
    await waitFor(() => reads.mock.calls.length === 2);
    await waitFor(() => repliesRead > before);
    await settle(() => sleep(100));
    expect(repliesRead - before).toBe(1);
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
