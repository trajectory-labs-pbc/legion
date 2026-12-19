import { afterEach, describe, expect, jest, test } from "bun:test";
import type { QueryClient } from "@tanstack/react-query";
import { act, screen } from "@testing-library/react";

import { ROW_FOCUS } from "@/parts/list";
import { useFlags } from "@/stores/flags";
import { ApiError, NetworkError } from "@/upstream/api";
import type { InboxRow, MyReplyRow } from "@/upstream/contract";
import { appKeymap } from "@/upstream/keys";
import { writesOf } from "@/upstream/writes";
import { appTree, StatusCorner } from "../../../tests/app";
import { INBOX_ASKS, INBOX_READS, inboxReads, UNREAD_THREAD } from "../../../tests/inbox";
import { press } from "../../../tests/keymap";
import { mount, unmountAll } from "../../../tests/mount";
import { answerReads, holdReads, json, waitFor } from "../../../tests/network";
import { settle } from "../../../tests/react";
import { openToasts, toastLines } from "../../../tests/toasts";
import { answerRoute, realClock, tick } from "../../../tests/upstream";
import { setWidth } from "../../../tests/viewport";
import { signedInClient } from "../../../tests/writes";
import { InboxPage } from "./page";

const THREAD_ID = `reply:${UNREAD_THREAD.thread_id}`;
const UNTIL = "2030-01-07T09:00:00Z";
const SNOOZED: InboxRow = { ...INBOX_ASKS.oneChoice, snoozed_until: UNTIL };
const OPEN_ASK = INBOX_ASKS.withOptions;
const refusal = () => new ApiError(403, { code: "FORBIDDEN", error: "not yours" });
/** A route's answer, called with the request's `*` segments, its body and its bounds. */
type Answer = (...args: unknown[]) => Promise<unknown>;

afterEach(() => {
  sessionStorage.clear();
});

/** The Inbox with the status corner, which holds the toasts and the pending-writes indicator. */
async function draw({
  width = 900,
  path = "/",
  client = signedInClient(),
  threads = [UNREAD_THREAD],
  asks = [OPEN_ASK, SNOOZED],
}: {
  width?: number;
  path?: string;
  client?: QueryClient;
  threads?: MyReplyRow[];
  asks?: InboxRow[];
} = {}) {
  setWidth(width);
  answerReads(INBOX_READS, inboxReads({ inbox: () => asks, replies: () => threads }));
  answerReads(["/api/v1/credentials/capabilities"], () => json({ machine_code_page: false }));
  answerReads(["/api/v1/issues/:key/subscribers"], () => json([]));
  answerReads(["/api/v1/me/agents/state"], () => json({}));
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
  return client;
}

/** The focusable part of the list's row whose line reads `line`. */
const row = (line: string) => {
  const found = [...document.querySelectorAll<HTMLElement>('[data-slot="list-row"]')].find(
    (each) => each.textContent?.includes(line) === true
  );
  return found?.querySelector<HTMLElement>(ROW_FOCUS) ?? null;
};
const threadLine = UNREAD_THREAD.subject;

async function pressKey(key: string, init: KeyboardEventInit = {}): Promise<boolean> {
  const pressed = press(appKeymap, key, init);
  await settle(async () => {});
  return pressed;
}

/** What the pending-writes indicator says, empty while it shows nothing. */
const indicator = () =>
  document.querySelector('[data-testid="pending-writes"]')?.parentElement?.textContent ?? "";

/** How many places on the page say `words`, beside the toasts and what Base UI announces of them. */
const placesBesideToasts = (words: string) => {
  const page = document.body.cloneNode(true) as HTMLElement;
  for (const toasts of page.querySelectorAll(
    '[data-slot="toast-viewport"], [aria-atomic="true"]'
  )) {
    toasts.remove();
  }
  return (page.textContent ?? "").split(words).length - 1;
};

async function pressToastAction() {
  await pressKey("Z", { shiftKey: true });
}

describe("a row dismiss", () => {
  test("INB-115 INB-176 e dismisses the focused thread, and Shift+Z presses Undo, which shows nothing more", async () => {
    const dismissed = answerRoute<Answer>("POST", "/api/v1/me/inbox/dismiss");
    dismissed.mockResolvedValue({ dismissed: 1 } as never);
    await draw();
    act(() => row(threadLine)?.focus());
    expect(await pressKey("e")).toBe(true);
    await waitFor(() => dismissed.mock.calls.length === 1);
    expect(dismissed.mock.calls[0]?.[0]).toMatchObject({ threads: [THREAD_ID] });
    await waitFor(() => toastLines().includes("Dismissed"));
    expect(openToasts().find(({ line }) => line === "Dismissed")?.action).toBe("Undo");
    await pressToastAction();
    await waitFor(() => dismissed.mock.calls.length === 2);
    expect(dismissed.mock.calls[1]?.[0]).toEqual({ restore: true, threads: [THREAD_ID] });
    await waitFor(() => !toastLines().includes("Dismissed"));
    expect(toastLines()).toEqual([]);
  });

  test("INB-176 Backspace dismisses too, and the button's Undo puts the thread back", async () => {
    const dismissed = answerRoute<Answer>("POST", "/api/v1/me/inbox/dismiss");
    dismissed.mockResolvedValue({ dismissed: 1 } as never);
    await draw();
    act(() => row(threadLine)?.focus());
    expect(await pressKey("Backspace")).toBe(true);
    await waitFor(() => toastLines().includes("Dismissed"));
    const undo = [...document.querySelectorAll<HTMLButtonElement>('[data-slot="toast"] button')];
    await settle(async () => undo[0]?.click());
    await waitFor(() => dismissed.mock.calls.length === 2);
    expect(dismissed.mock.calls[1]?.[0]).toEqual({ restore: true, threads: [THREAD_ID] });
  });

  test("INB-176 a refusal shows one one-line toast with Retry, the rest in its tooltip, and nothing else", async () => {
    const dismissed = answerRoute<Answer>("POST", "/api/v1/me/inbox/dismiss");
    dismissed.mockRejectedValue(refusal());
    await draw();
    act(() => row(threadLine)?.focus());
    await pressKey("e");
    await waitFor(() => toastLines().length === 1);
    expect(openToasts()).toEqual([
      { line: "Could not dismiss 1 thread", tooltip: "not yours.", action: "Retry" },
    ]);
    // No other place on the page says it, and the indicator lets the write go once it ends.
    expect(placesBesideToasts("Could not dismiss")).toBe(0);
    expect(indicator()).toBe("");
    // The rollback put the row back, and Retry sends it again.
    await waitFor(() => row(threadLine) !== null);
    await pressToastAction();
    await waitFor(() => dismissed.mock.calls.length === 2);
  });

  test("INB-115 a Retry of a refused dismiss of the row read in the list's place is the reader's own move", async () => {
    const dismissed = answerRoute<Answer>("POST", "/api/v1/me/inbox/dismiss");
    dismissed.mockRejectedValue(refusal());
    holdReads("/api/v1/issues/:key", "/api/v1/issues/:key/comments", "/api/v1/asks/:id");
    await draw();
    await settle(async () => row(threadLine)?.click());
    const inPlace = () => screen.queryByRole("region", { name: "Reading pane" });
    await waitFor(() => inPlace()?.textContent?.includes(threadLine) === true);
    await pressKey("e");
    await waitFor(() => toastLines().length === 1);
    // The refusal put the row back, and the reader opens it again.
    const back = screen.queryByRole("button", { name: "Back to the Inbox list" });
    if (back !== null) await settle(async () => back.click());
    await waitFor(() => row(threadLine) !== null);
    await settle(async () => row(threadLine)?.click());
    await waitFor(() => inPlace()?.textContent?.includes(threadLine) === true);
    dismissed.mockResolvedValue({ dismissed: 1 } as never);
    await pressToastAction();
    await waitFor(() => dismissed.mock.calls.length === 2);
    // Its own write took the row out, so the view reads the next row, with no line.
    await waitFor(() => inPlace()?.textContent?.includes(threadLine) === false);
    expect(screen.queryByText("This item left your Inbox.")).toBeNull();
  });

  test("INB-176 a late dismiss is pending in the indicator with no toast; stopped, it may have been made, and Retry sends a new write", async () => {
    const dismissed = answerRoute<Answer>("POST", "/api/v1/me/inbox/dismiss");
    dismissed.mockRejectedValue(
      new NetworkError("/api/v1/me/inbox/dismiss", new TypeError("Failed to fetch"))
    );
    await draw();
    jest.useFakeTimers();
    try {
      act(() => row(threadLine)?.focus());
      await pressKey("e");
      // Past the send deadline the write is late: pending in the indicator, with no toast.
      await tick(31_000, 2_000);
      expect(indicator()).toContain("Stop trying");
      expect(toastLines()).toEqual([]);
      const stop = [...document.querySelectorAll("button")].find(
        (button) => button.textContent === "Stop trying"
      );
      await settle(async () => stop?.click());
      expect(openToasts()).toEqual([
        {
          line: "Dispatch has not confirmed the dismissal of 1 thread",
          tooltip: "it may have been made. Dismissing it again sends a new write.",
          action: "Retry",
        },
      ]);
      expect(indicator()).toBe("");
      const keys = () =>
        dismissed.mock.calls.map((call) => (call[1] as unknown as { key: string }).key);
      const before = keys().length;
      dismissed.mockResolvedValue({ dismissed: 1 } as never);
      await pressToastAction();
      await tick(0);
      await waitFor(() => keys().length > before);
      expect(new Set(keys()).size).toBe(2);
    } finally {
      realClock();
    }
  });

  test("a dismiss a reload took up shows its refusal in the indicator, with Retry and Discard", async () => {
    const dismissed = answerRoute<Answer>("POST", "/api/v1/me/inbox/dismiss");
    dismissed.mockImplementation(() => new Promise<never>(() => {}));
    await draw();
    act(() => row(threadLine)?.focus());
    await pressKey("e");
    await waitFor(() => dismissed.mock.calls.length === 1);
    // The reload: the page goes, and a new one takes up the write it kept.
    unmountAll();
    dismissed.mockRejectedValue(refusal());
    const client = await draw();
    act(() => writesOf(client).resume("reader"));
    await waitFor(() => indicator().includes("not yours"));
    expect(indicator()).toContain("Retry");
    expect(indicator()).toContain("Discard");
    expect(toastLines()).toEqual([]);
  });
});

describe("an un-snooze", () => {
  test("INB-173 Shift+H brings the shown ask back, and Undo snoozes it again until its moment", async () => {
    const unsnoozed = answerRoute<Answer>("DELETE", "/api/v1/me/asks/*/snooze");
    unsnoozed.mockResolvedValue(undefined as never);
    const snoozed = answerRoute<Answer>("PUT", "/api/v1/me/asks/*/snooze");
    snoozed.mockResolvedValue({} as never);
    await draw({ width: 1440, path: `/?item=${SNOOZED.id}` });
    expect(await pressKey("H", { shiftKey: true })).toBe(true);
    await waitFor(() => unsnoozed.mock.calls.length === 1);
    expect(unsnoozed.mock.calls[0]?.[0]).toBe(SNOOZED.id);
    await waitFor(() => toastLines().includes("Un-snoozed"));
    await pressToastAction();
    await waitFor(() => snoozed.mock.calls.length === 1);
    expect(snoozed.mock.calls[0]?.slice(0, 2)).toEqual([SNOOZED.id, { snoozed_until: UNTIL }]);
    await waitFor(() => !toastLines().includes("Un-snoozed"));
    expect(toastLines()).toEqual([]);
  });

  test("INB-173 while Undo snoozes the ask again, the pane stays on it", async () => {
    // A second snoozed ask keeps Later in the list, folded once the shown ask is out of it.
    const alsoSnoozed = { ...INBOX_ASKS.severalChoices, snoozed_until: UNTIL };
    const served = [OPEN_ASK, SNOOZED, alsoSnoozed];
    const unsnoozed = answerRoute<Answer>("DELETE", "/api/v1/me/asks/*/snooze");
    unsnoozed.mockImplementation(async () => {
      served[1] = { ...SNOOZED, snoozed_until: null };
      return undefined as never;
    });
    const snoozed = answerRoute<Answer>("PUT", "/api/v1/me/asks/*/snooze");
    snoozed.mockImplementation(() => new Promise<never>(() => {}));
    await draw({
      width: 1440,
      path: `/?item=${SNOOZED.id}`,
      asks: served,
    });
    await pressKey("H", { shiftKey: true });
    await waitFor(() => toastLines().includes("Un-snoozed"));
    const later = screen.getByRole("button", { name: /^Later/ });
    if (later.getAttribute("aria-expanded") === "true") await settle(async () => later.click());
    expect(later.getAttribute("aria-expanded")).toBe("false");
    await pressToastAction();
    await waitFor(() => snoozed.mock.calls.length === 1);
    await settle(async () => {});
    const pane = screen.getByRole("complementary", { name: "Reading pane" });
    expect(pane.textContent).toContain("Where does the canary run?");
  });

  test("INB-173 a refused un-snooze shows one toast with Retry, and the indicator lets it go", async () => {
    const unsnoozed = answerRoute<Answer>("DELETE", "/api/v1/me/asks/*/snooze");
    unsnoozed.mockRejectedValue(refusal());
    await draw({ width: 1440, path: `/?item=${SNOOZED.id}` });
    await pressKey("H", { shiftKey: true });
    await waitFor(() => toastLines().length === 1);
    expect(openToasts()).toEqual([
      { line: "Couldn't un-snooze this ask", tooltip: "not yours", action: "Retry" },
    ]);
    expect(indicator()).toBe("");
  });

  test("INB-173 control: Shift+H on an ask that is not snoozed stays the browser's", async () => {
    const unsnoozed = answerRoute<Answer>("DELETE", "/api/v1/me/asks/*/snooze");
    await draw({ width: 1440, path: `/?item=${OPEN_ASK.id}` });
    expect(await pressKey("H", { shiftKey: true })).toBe(false);
    expect(unsnoozed.mock.calls.length).toBe(0);
  });
  test("INB-115 INB-116 INB-173 the write keys stand down inside an ask card", async () => {
    const unsnoozed = answerRoute<Answer>("DELETE", "/api/v1/me/asks/*/snooze");
    await draw({ width: 1440, path: `/?item=${SNOOZED.id}` });
    await waitFor(() => document.querySelector("[data-ask-answering] button") !== null);
    act(() => document.querySelector<HTMLElement>("[data-ask-answering] button")?.focus());
    expect(await pressKey("H", { shiftKey: true })).toBe(false);
    expect(await pressKey("h")).toBe(false);
    expect(unsnoozed.mock.calls.length).toBe(0);
  });
});

describe("mark read", () => {
  test("INB-202 u marks the focused thread read, with no toast", async () => {
    const marked = answerRoute<Answer>("PUT", "/api/v1/me/threads/*/read");
    marked.mockResolvedValue(undefined as never);
    await draw();
    act(() => row(threadLine)?.focus());
    expect(await pressKey("u")).toBe(true);
    await waitFor(() => marked.mock.calls.length === 1);
    expect(marked.mock.calls[0]?.slice(0, 2)).toEqual([
      UNREAD_THREAD.thread_id,
      { read_through: UNREAD_THREAD.reply.created_at },
    ]);
    await settle(async () => {});
    expect(toastLines()).toEqual([]);
  });

  test("INB-202 u waits for the thread's mark that is out", async () => {
    const marked = answerRoute<Answer>("PUT", "/api/v1/me/threads/*/read");
    marked.mockImplementation(() => new Promise<never>(() => {}));
    await draw();
    act(() => row(threadLine)?.focus());
    expect(await pressKey("u")).toBe(true);
    await waitFor(() => marked.mock.calls.length === 1);
    expect(await pressKey("u")).toBe(false);
    expect(marked.mock.calls.length).toBe(1);
  });

  test("INB-202 a refused mark shows one toast with Retry, and the indicator lets it go", async () => {
    const marked = answerRoute<Answer>("PUT", "/api/v1/me/threads/*/read");
    marked.mockRejectedValue(refusal());
    await draw();
    act(() => row(threadLine)?.focus());
    await pressKey("u");
    await waitFor(() => toastLines().length === 1);
    expect(openToasts()).toEqual([
      { line: "Couldn't mark this thread read", tooltip: "not yours", action: "Retry" },
    ]);
    expect(indicator()).toBe("");
    await pressToastAction();
    await waitFor(() => marked.mock.calls.length === 2);
  });
});

describe("h", () => {
  test("INB-116 moves the focus to the Snooze of the pane's head", async () => {
    await draw({ width: 1440, path: `/?item=${OPEN_ASK.id}` });
    await waitFor(() => document.querySelector("[data-inbox-snooze]") !== null);
    expect(await pressKey("h")).toBe(true);
    expect(document.activeElement?.matches("[data-inbox-snooze]")).toBe(true);
  });
});

describe("the toasts of the page", () => {
  test("close when the page that raised them closes", async () => {
    const dismissed = answerRoute<Answer>("POST", "/api/v1/me/inbox/dismiss");
    dismissed.mockResolvedValue({ dismissed: 1 } as never);
    await draw();
    act(() => row(threadLine)?.focus());
    await pressKey("e");
    await waitFor(() => toastLines().includes("Dismissed"));
    act(() => useFlags.getState().turn("new-inbox", false));
    await waitFor(() => !toastLines().includes("Dismissed"));
  });
  test("a write that ends after the page closed raises none", async () => {
    const dismissed = answerRoute<Answer>("POST", "/api/v1/me/inbox/dismiss");
    let land: (answer: never) => void = () => undefined;
    dismissed.mockImplementation(() => new Promise<never>((resolve) => (land = resolve)));
    await draw();
    act(() => row(threadLine)?.focus());
    await pressKey("e");
    await waitFor(() => dismissed.mock.calls.length === 1);
    act(() => useFlags.getState().turn("new-inbox", false));
    await settle(async () => land({ dismissed: 1 } as never));
    expect(toastLines()).toEqual([]);
  });
});
