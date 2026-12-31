import { afterEach, describe, expect, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { PeekInboxIcon } from "@/commands/icons";
import { asksWaitingCountQuery } from "@/upstream/queries";
import { renderApp } from "../../tests/app";
import { GlobalCommands } from "../../tests/global-shell";
import { INBOX_TWO_FOR_READER, inboxReads, unasked } from "../../tests/inbox";
import {
  answerShellReads,
  json,
  readFailed,
  readRefused,
  refusalLanded,
  type ShellAnswer,
  waitFor,
} from "../../tests/network";
import { iconButtonNames, settle, shapesOf, sleep, tooltipOf } from "../../tests/react";
import { CompactHeader } from "./compact-header";

/** The key of the Inbox read the refusals answer. */
// The Inbox count's own read: the inbox's asks that wait on the reader (`inboxReads`).
const INBOX_KEY = asksWaitingCountQuery().queryKey;

const PEEK = "Peek inbox";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0).reverse()) cleanup();
});

/** The shell reads the last `mount` was asked, in order. */
let answered: string[] = [];

function mount(
  children: ReactNode,
  answer: (url: string) => ShellAnswer = () => undefined,
  client = new QueryClient()
) {
  answered = answerShellReads(answer).asked;
  const view = renderApp(
    <>
      <GlobalCommands />
      {children}
    </>,
    { path: "/agents", client }
  );
  cleanups.push(() => view.unmount());
  return view.container;
}

describe("CompactHeader", () => {
  test("is one 44 px row", () => {
    const header = mount(
      <CompactHeader navigationOpen={false} onInbox onOpenNavigation={() => {}} />
    ).querySelector("header");
    expect(header?.className).toContain("h-bar");
    expect(header?.className).not.toContain("wrap");
  });

  test("on the Inbox its link is the open page, with no Peek", () => {
    const home = mount(
      <CompactHeader navigationOpen={false} onInbox onOpenNavigation={() => {}} />
    );
    const current = home.querySelector('[aria-current="page"]');
    expect(current?.textContent).toBe("Inbox");
    expect(home.querySelector(`[aria-label="${PEEK}"]`)).toBeNull();
  });

  test("elsewhere the Inbox links home, beside a Peek at the inbox", () => {
    const away = mount(
      <CompactHeader navigationOpen={false} onInbox={false} onOpenNavigation={() => {}} />
    );
    const links = [...away.querySelectorAll("a")].map(
      (a) => `${a.textContent} ${a.getAttribute("href")}`
    );
    expect(links).toEqual(["Dispatch /", "Inbox /"]);
    // The name draws the app's focus ring, not the browser's.
    expect(away.querySelector("a")?.className).toContain("focus-visible:outline-focus");
    expect(away.querySelector('[aria-current="page"]')).toBeNull();
    expect(away.querySelector(`[aria-label="${PEEK}"]`)).not.toBeNull();
  });

  test("Peek has the catalog's one name and its own icon, and its tooltip shows the name with its key", async () => {
    const away = mount(
      <CompactHeader navigationOpen={false} onInbox={false} onOpenNavigation={() => {}} />
    );
    const peek = away.querySelector<HTMLButtonElement>(`[aria-label="${PEEK}"]`);
    if (peek === null) throw new Error("no Peek");
    expect(peek.textContent).toBe("");
    expect(peek.querySelector("svg")?.innerHTML).toBe(shapesOf(PeekInboxIcon));
    const tooltip = await tooltipOf(peek);
    expect(tooltip.text).toStartWith(PEEK);
    expect(tooltip.keys).toEqual(["I"]);
  });

  test("the Inbox counts what waits on the reader in the mark; unread agents are muted", async () => {
    const header = mount(
      <CompactHeader navigationOpen={false} onInbox onOpenNavigation={() => {}} />,
      (url) =>
        url.includes("/api/v1/me/agents/state")
          ? json({ one: { unread_replies: 2 } })
          : inboxReads({ inbox: () => INBOX_TWO_FOR_READER, unread: 3 })(url)
    );
    const agentsLink = () => header.querySelector('a[href="/agents"]');
    const mark = () => header.querySelector('[data-slot="attention-mark"]');
    await waitFor(() => agentsLink() !== null && mark() !== null);
    // Two asks wait on the reader; the third waits on someone else, and unread threads are not counted.
    const marks = [...header.querySelectorAll('[data-slot="attention-mark"]')];
    expect(marks.map((mark) => mark.getAttribute("aria-label"))).toEqual(["Needs you: 2"]);
    expect(marks[0]?.closest("a")?.getAttribute("href")).toBe("/");
    const unread = agentsLink()?.lastElementChild;
    expect(unread?.textContent).toBe("2");
    expect(unread?.className).toContain("text-muted-foreground");
  });

  test("with nothing waiting on the reader, the Inbox shows its unread threads, muted", async () => {
    const header = mount(
      <CompactHeader navigationOpen={false} onInbox onOpenNavigation={() => {}} />,
      inboxReads({ unread: 3 })
    );
    const count = () => header.querySelector('a[href="/"] [data-slot="count"]');
    await waitFor(() => count() !== null);
    expect(count()?.textContent).toBe("3");
    expect(header.querySelector('[data-slot="attention-mark"]')).toBeNull();
    // The row names its count on hover, as the Agents row does.
    expect(count()?.closest("a")?.getAttribute("title")).toBe("3 unread threads");
  });

  test("an Inbox read the server refuses or cannot find draws no line and no Retry", async () => {
    for (const status of [403, 404] as const) {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const header = mount(
        <CompactHeader navigationOpen={false} onInbox onOpenNavigation={() => {}} />,
        inboxReads({ inbox: () => readRefused(status), unread: 3 }),
        client
      );
      // The refusal landed, and the header drew what it makes of it.
      await waitFor(() => refusalLanded(client, INBOX_KEY, status));
      await sleep(100);
      expect(header.textContent).not.toContain("Inbox count");
      expect(header.querySelector("button[aria-busy], [role='alert']")).toBeNull();
      for (const cleanup of cleanups.splice(0).reverse()) cleanup();
    }
  });

  test("a failed Inbox count shows its failed line, whose Retry asks every read again", async () => {
    let failing = true;
    const header = mount(
      <CompactHeader navigationOpen={false} onInbox onOpenNavigation={() => {}} />,
      inboxReads({ inbox: () => (failing ? readFailed() : []), unread: 3 }),
      new QueryClient({ defaultOptions: { queries: { retry: false } } })
    );
    const retry = () =>
      [...header.querySelectorAll("button")].find((b) => b.textContent === "Retry");
    const count = () => header.querySelector('a[href="/"] [data-slot="count"]');
    await waitFor(() => retry() !== undefined);
    expect(header.textContent).toContain("Could not load the Inbox count.");
    // The 44 px bar has no room for the sentence: it takes the line below.
    expect(header.querySelector("header")?.textContent).not.toContain("Could not load");
    expect(count()).toBeNull();
    answered.length = 0;
    failing = false;
    settle(() => retry()?.click());
    await waitFor(() => count() !== null);
    expect(unasked(answered)).toEqual([]);
    expect(count()?.textContent).toBe("3");
  });

  test("Menu, an icon as Peek is, says whether the navigation is open and opens it", async () => {
    let opened = 0;
    const container = mount(
      <CompactHeader navigationOpen onInbox={false} onOpenNavigation={() => (opened += 1)} />
    );
    const menu = container.querySelector<HTMLButtonElement>('button[aria-label="Menu"]');
    // Each button at the bar's right is an icon whose tooltip says its name.
    expect(await iconButtonNames(menu?.parentElement)).toEqual([PEEK, "Menu"]);
    expect(menu?.getAttribute("aria-expanded")).toBe("true");
    settle(() => menu?.click());
    expect(opened).toBe(1);
  });
});
