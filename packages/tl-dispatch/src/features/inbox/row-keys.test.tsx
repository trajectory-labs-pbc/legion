import { beforeEach, describe, expect, mock, test } from "bun:test";
import { act, screen } from "@testing-library/react";

import { ROW_FOCUS } from "@/parts/list";
import { ToastHost } from "@/parts/toasts";
import { useFlags } from "@/stores/flags";
import type { InboxRow, MyReplyRow } from "@/upstream/contract";
import { appKeymap } from "@/upstream/keys";
import { appTree } from "../../../tests/app";
import {
  answerThread,
  INBOX_ASKS,
  INBOX_READS,
  inboxReads,
  UNREAD_THREAD,
} from "../../../tests/inbox";
import { press } from "../../../tests/keymap";
import { mount } from "../../../tests/mount";
import { answerReads, json, waitFor } from "../../../tests/network";
import { settle } from "../../../tests/react";
import { toastLines as toasts } from "../../../tests/toasts";
import { agentRow } from "../../../tests/upstream";
import { setWidth } from "../../../tests/viewport";
import { signedInClient } from "../../../tests/writes";
import { InboxPage } from "./page";

/** Two asks on two issues, so a copy names the row it took. */
const ASK = INBOX_ASKS.withOptions;
const OTHER_ASK: InboxRow = {
  ...INBOX_ASKS.oneChoice,
  issue: { key: "CORE-2", title: "Canary", assignee: null },
  issue_key: "CORE-2",
};
const AGENT_THREAD = agentRow("0b7d5a52-6f10-4c39-9d7e-3a2f1c0000a1", {
  subject: "Status of the run",
});
const keyOf = (ask: InboxRow) => ask.issue_key ?? "";
const referenceOf = (ask: InboxRow) => `dispatch://${keyOf(ask)}/ask/${ask.id}`;

/** What the stubbed clipboard was given, and whether it takes the next write. */
let copied: string[] = [];
let refuses = false;
const writeText = mock(async (text: string) => {
  if (refuses) throw new Error("NotAllowedError");
  copied.push(text);
});

beforeEach(() => {
  copied = [];
  refuses = false;
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
});

async function draw(width: number) {
  setWidth(width);
  const threads: MyReplyRow[] = [UNREAD_THREAD, AGENT_THREAD];
  answerReads(INBOX_READS, inboxReads({ inbox: () => [ASK, OTHER_ASK], replies: () => threads }));
  answerReads(["/api/v1/credentials/capabilities"], () => json({ machine_code_page: false }));
  // The pane reads its issue's subscribers, and there are none.
  answerReads(["/api/v1/issues/:key/subscribers"], () => json([]));
  const client = signedInClient();
  useFlags.getState().turn("new-inbox", true);
  mount(
    appTree(
      <>
        <InboxPage />
        <ToastHost />
      </>,
      { path: "/", client }
    )
  );
  await screen.findByRole("heading", { name: "Inbox" });
  await waitFor(() => client.isFetching() === 0);
  await waitFor(() => screen.queryByRole("status", { name: "Loading your inbox" }) === null);
}

/** The focusable part of the list's row whose line reads `line`; Blocked on you, above the
 *  list, can show the same line. */
const row = (line: string) => {
  const found = [...document.querySelectorAll<HTMLElement>('[data-slot="list-row"]')].find(
    (each) => each.textContent?.includes(line) === true
  );
  const focus = found?.querySelector<HTMLElement>(ROW_FOCUS);
  if (focus === null || focus === undefined) throw new Error(`no row reads "${line}"`);
  return focus;
};
const shown = (ask: InboxRow) => row(ask.question).getAttribute("aria-current") === "true";

/** Presses `key` and lets the copy and its toast land. */
async function pressKey(key: string, init: KeyboardEventInit = {}): Promise<boolean> {
  const pressed = press(appKeymap, key, init);
  await settle(async () => {});
  return pressed;
}

const readInPlace = () => screen.queryByRole("region", { name: "Reading pane" });

describe("the row copy keys, with no pane beside the list", () => {
  test("y copies a focused ask's reference and opens the ask in the list's place", async () => {
    await draw(900);
    act(() => row(OTHER_ASK.question).focus());
    expect(await pressKey("y")).toBe(true);
    expect(copied).toEqual([referenceOf(OTHER_ASK)]);
    expect(toasts()).toEqual(["Copied reference"]);
    await waitFor(() => readInPlace() !== null);
  });

  test("Shift+Y and $mod+. copy the key, and $mod+Shift+, the reference, as a Mac reports it too", async () => {
    await draw(900);
    act(() => row(OTHER_ASK.question).focus());
    expect(await pressKey("Y", { shiftKey: true })).toBe(true);
    expect(await pressKey(".", { ctrlKey: true, code: "Period" })).toBe(true);
    // Windows and Linux report the character with Shift; a Mac, with Cmd held, without it. The
    // test runs away from a Mac, where $mod is Ctrl, so the Mac's report holds Ctrl here.
    expect(await pressKey("<", { ctrlKey: true, shiftKey: true, code: "Comma" })).toBe(true);
    expect(await pressKey(",", { ctrlKey: true, shiftKey: true, code: "Comma" })).toBe(true);
    // Cmd and comma alone is the browser's.
    expect(await pressKey(",", { metaKey: true, code: "Comma" })).toBe(false);
    expect(copied).toEqual([
      keyOf(OTHER_ASK),
      keyOf(OTHER_ASK),
      referenceOf(OTHER_ASK),
      referenceOf(OTHER_ASK),
    ]);
  });

  test("on a thread row, y copies the thread's reference and opens nothing", async () => {
    await draw(900);
    act(() => row(UNREAD_THREAD.subject).focus());
    expect(await pressKey("y")).toBe(true);
    expect(copied).toEqual([`dispatch://CORE-1/comment/${UNREAD_THREAD.thread_id}`]);
    expect(readInPlace()).toBeNull();
  });

  test("an Agent row has no reference and no key, so both keys stay the browser's", async () => {
    await draw(900);
    act(() => row(AGENT_THREAD.subject).focus());
    expect(await pressKey("y")).toBe(false);
    expect(await pressKey("Y", { shiftKey: true })).toBe(false);
    expect(copied).toEqual([]);
    expect(toasts()).toEqual([]);
  });

  test("a refused copy shows Could not copy with Retry, which Shift+Z presses", async () => {
    await draw(900);
    refuses = true;
    act(() => row(OTHER_ASK.question).focus());
    expect(await pressKey("Y", { shiftKey: true })).toBe(true);
    expect(toasts()).toEqual(["Could not copy"]);
    expect(document.querySelector('[data-slot="toast"]')?.getAttribute("data-type")).toBe("danger");
    refuses = false;
    expect(await pressKey("Z", { shiftKey: true })).toBe(true);
    expect(copied).toEqual([keyOf(OTHER_ASK)]);
    expect(toasts()).toEqual([`Copied ${keyOf(OTHER_ASK)}`]);
  });
});

describe("the row copy keys beside the pane", () => {
  test("act on the row the pane shows, wherever the focus is, and open nothing", async () => {
    await draw(1280);
    const [read, other] = shown(ASK) ? [ASK, OTHER_ASK] : [OTHER_ASK, ASK];
    act(() => row(other.question).focus());
    expect(await pressKey("Y", { shiftKey: true })).toBe(true);
    expect(await pressKey("y")).toBe(true);
    expect(copied).toEqual([keyOf(read), referenceOf(read)]);
    expect(shown(read)).toBe(true);
  });
});

describe("the pane's keys from the list", () => {
  /** The pane's scroller, 800 px of 4000 px. */
  async function scrollerOf() {
    const scroller = await screen.findByTestId("inbox-pane-scroller");
    Object.defineProperty(scroller, "clientHeight", { value: 800 });
    Object.defineProperty(scroller, "scrollHeight", { value: 4000 });
    return scroller;
  }

  test("INB-394 Space, Shift+Space, g g and Shift+G scroll the pane while the focus is on nothing", async () => {
    await draw(1440);
    const scroller = await scrollerOf();
    settle(() => (document.activeElement as HTMLElement | null)?.blur());
    expect(await pressKey(" ")).toBe(true);
    expect(scroller.scrollTop).toBe(700);
    expect(await pressKey(" ", { shiftKey: true })).toBe(true);
    expect(scroller.scrollTop).toBe(0);
    expect(await pressKey("G", { shiftKey: true })).toBe(true);
    expect(scroller.scrollTop).toBe(4000);
    await pressKey("g");
    expect(await pressKey("g")).toBe(true);
    expect(scroller.scrollTop).toBe(0);
  });

  test("INB-394 on a row Space stays the row's own press, and Shift+G still scrolls", async () => {
    await draw(1440);
    const scroller = await scrollerOf();
    settle(() => row(ASK.question).focus());
    expect(await pressKey(" ")).toBe(false);
    expect(scroller.scrollTop).toBe(0);
    expect(await pressKey("G", { shiftKey: true })).toBe(true);
    expect(scroller.scrollTop).toBe(4000);
  });

  const replyBox = () => document.querySelector("[data-inbox-thread-body] textarea");

  test("INB-395 r moves the focus to the shown thread's reply box, and does nothing on an ask", async () => {
    answerThread();
    await draw(1440);
    settle(() => row(ASK.question).click());
    expect(await pressKey("r")).toBe(false);
    settle(() => row(UNREAD_THREAD.subject).click());
    await waitFor(() => replyBox() !== null);
    expect(await pressKey("r")).toBe(true);
    expect(document.activeElement).toBe(replyBox());
  });

  test("INB-395 under 1024 px r on a focused thread opens it at its reply box", async () => {
    answerThread();
    await draw(900);
    settle(() => row(UNREAD_THREAD.subject).focus());
    expect(await pressKey("r")).toBe(true);
    await waitFor(() => replyBox() !== null && document.activeElement === replyBox());
    expect(document.activeElement).toBe(replyBox());
  });
});
