import { afterEach, describe, expect, test } from "bun:test";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http } from "msw";
import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { SEARCH_QUERY_MAX } from "@/data/inbox/empty-list";
import type { CredentialPendingRow, InboxRow, MyReplyRow } from "@/upstream/contract";
import { appKeymap } from "@/upstream/keys";
import { renderApp } from "../../../tests/app";
import { ShellKeys } from "../../../tests/global-shell";
import {
  INBOX_ASKS,
  INBOX_READS,
  inboxReads,
  PENDING_CREDENTIAL_REQUEST,
  UNREAD_THREAD,
} from "../../../tests/inbox";
import { press } from "../../../tests/keymap";
import { answerReads, json, readFailed, waitFor } from "../../../tests/network";
import { render, settle } from "../../../tests/react";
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

/** Each move the router made, as the address bar would show it after the move. */
const moves: string[] = [];
/** Steps back one entry, as the browser's Back does. */
const history: { back?: () => void } = {};

/** Records each move of the router, a replacing one too, and gives the test the Back button. */
function Address() {
  const { key, pathname, search } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    moves.push(`${pathname}${search}`);
  }, [key, pathname, search]);
  useEffect(() => {
    history.back = () => void navigate(-1);
  }, [navigate]);
  return null;
}
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  moves.splice(0);
});

async function draw(
  path: string,
  asks: InboxRow[] = ASKS,
  threads: MyReplyRow[] = [UNREAD_THREAD],
  requests: CredentialPendingRow[] | (() => Response) = []
) {
  answerReads(
    INBOX_READS,
    inboxReads({
      inbox: () => asks,
      replies: () => threads,
      credentialRequests: typeof requests === "function" ? requests : () => requests,
    })
  );
  // Upstream's credential section asks whether the machine code page exists.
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
  await screen.findByRole("heading", { name: "Inbox" });
  // Every read lands inside `act`.
  await waitFor(() => client.isFetching() === 0);
}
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
  test("with no ?group=, the reader's own list starts with the Needs you mark, then the urgencies", async () => {
    await draw("/");
    await screen.findByText("Which release path?");
    const first = headers()[0];
    expect(first?.querySelector('[aria-label="Needs you: 2"]')).not.toBeNull();
    // The thread is in Needs you; the ask whose turn is an agent's is under its urgency.
    expect(headerOf("Agent: Done.")).toBe(first ?? null);
    expect(headerOf("Is the retry fixed?")?.textContent).toContain("Blocking");
    // Each urgency group shows its urgency as the rows' bars; Needs you shows its mark alone.
    expect(
      headerOf("Is the retry fixed?")?.querySelector('[aria-label="Urgency: Blocking"]')
    ).not.toBeNull();
    expect(first?.querySelector('[data-slot="bars-glyph"]')).toBeNull();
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
    expect(
      headerOf("Which release path?")?.querySelector('[aria-label="Priority: No priority"]')
    ).not.toBeNull();
  });

  test("?group=type gives each group its kind's icon, as the rows' badge draws it", async () => {
    await draw("/?group=type");
    await screen.findByText("Which release path?");
    const glyph = headerOf("Which release path?")?.querySelector('svg[role="img"]');
    expect(glyph?.getAttribute("aria-label")).toBe(
      document.querySelector('[data-slot="list-row"] span[role="img"]')?.getAttribute("aria-label")
    );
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

  test("an ?item= in the folded Later band opens the band, and the row is the open one", async () => {
    const asks = [
      ...ASKS,
      ask("snoozed", "Ship on Friday?", { snoozed_until: "2099-01-01T00:00:00Z" }),
    ];
    await draw("/", asks);
    // Later folded first, whatever an earlier test left in this browser.
    if (fold(/^Later/).getAttribute("aria-expanded") === "true") {
      await userEvent.click(fold(/^Later/));
    }
    expect(fold(/^Later/).getAttribute("aria-expanded")).toBe("false");
    for (const view of mounted.splice(0)) view.unmount();
    await draw("/?item=snoozed", asks);
    await waitFor(() => fold(/^Later/).getAttribute("aria-expanded") === "true");
    const open = document.querySelector('[data-slot="list-row"][aria-current="true"]');
    expect(open?.textContent).toContain("Ship on Friday?");
    // Folded again while the row stays named, the band stays folded.
    await userEvent.click(fold(/^Later/));
    await settle(async () => {});
    expect(fold(/^Later/).getAttribute("aria-expanded")).toBe("false");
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

  test("the secret requests stand above the list, and no banner does", async () => {
    await draw("/", ASKS, [], [PENDING_CREDENTIAL_REQUEST]);
    const requests = await screen.findByText("Secret requests");
    // The request is a row of the list's kind, decided on the broker's page.
    const review = screen.getByRole("link", { name: /^Review on the broker/ });
    expect(review.getAttribute("href")).toBe(PENDING_CREDENTIAL_REQUEST.approve_url ?? "");
    expect(review.closest('[data-slot="list-row"]')?.textContent).toContain("DEMO_API_KEY");
    const firstGroup = headerOf("Which release path?");
    expect(firstGroup).not.toBeNull();
    expect(
      firstGroup
        ? requests.compareDocumentPosition(firstGroup) & Node.DOCUMENT_POSITION_FOLLOWING
        : 0
    ).toBeTruthy();
    expect(screen.queryByText(/^Blocked on you/)).toBeNull();
  });

  test("the header says how long the oldest thing waiting on the reader has waited", async () => {
    // The reader's own ask is the older; the others' asks and the thread wait on no decision.
    const now = Date.now();
    const at = (minutesAgo: number) => new Date(now - minutesAgo * 60_000).toISOString();
    await draw(
      "/",
      [
        ask("mine", "Which release path?", { created_at: at(20) }),
        ask("theirs", "Who reviews the docs?", {
          created_at: at(90),
          issue: { assignee: "someone", key: "CORE-2", title: "Docs" },
          waiting_on_person: "someone",
        }),
      ],
      [],
      [{ ...PENDING_CREDENTIAL_REQUEST, requested_at: at(5) }]
    );
    const oldest = await screen.findByText(/^Oldest/);
    expect(oldest.closest("header")?.textContent).toContain("Inbox");
    expect(oldest.textContent).toContain("20m");
  });

  test("the header names no oldest wait when nothing waits on the reader", async () => {
    // Another person's ask waits on them, so the reader's own list is empty.
    await draw("/", [ASKS[2] as InboxRow], []);
    await screen.findByText("Nothing needs you");
    expect(screen.queryByText(/^Oldest/)).toBeNull();
  });

  test("a request's time comes before its action, on one line beside the row's two", async () => {
    await draw("/", ASKS, [], [PENDING_CREDENTIAL_REQUEST]);
    const review = await screen.findByRole("link", { name: /^Review on the broker/ });
    const trailing = review.parentElement;
    expect(trailing?.parentElement?.getAttribute("data-slot")).toBe("list-row");
    expect(trailing?.firstElementChild?.getAttribute("data-slot")).toBe("time");
    expect(review.textContent).toContain("Review on the broker");
  });

  for (const width of [1440, 390]) {
    test(`at ${width} px a request's action is its glyph alone, so the name keeps the width`, async () => {
      setWidth(width);
      await draw("/", ASKS, [], [PENDING_CREDENTIAL_REQUEST]);
      const review = await screen.findByRole("link", { name: /^Review on the broker/ });
      expect(review.getAttribute("data-variant")).toBe("ghost");
      expect(review.getAttribute("data-size")).toBe("icon-sm");
      expect(review.hasAttribute("data-hit-area")).toBe(true);
      expect(review.querySelector(".sr-only")?.textContent).toBe("Review on the broker");
    });
  }

  test("an expired request offers Dismiss, which dismisses it", async () => {
    const dismissed: string[] = [];
    answerRequests(
      http.post("/api/v1/credential-requests/:id/dismiss", ({ request }) => {
        dismissed.push(request.url);
        return new Promise<Response>(() => {});
      })
    );
    await draw("/", ASKS, [], [{ ...PENDING_CREDENTIAL_REQUEST, state: "expired" }]);
    await screen.findByText("Secret requests");
    expect(screen.queryByRole("link", { name: /^Review on the broker/ })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    await waitFor(() => dismissed.length === 1);
    expect(dismissed[0]).toEndWith("/api/v1/credential-requests/record-1/dismiss");
  });

  test("a failed read of the secret requests says so, with a Retry", async () => {
    await draw("/", ASKS, [], readFailed);
    const failure = (await screen.findByText("Could not load the secret requests.")).closest(
      '[role="alert"]'
    );
    if (!(failure instanceof HTMLElement)) throw new Error("the failure is not announced");
    expect(within(failure).getByRole("button", { name: "Retry" })).toBeDefined();
  });

  test("a machine login offers no code page while this Dispatch serves none", async () => {
    await draw("/", ASKS, [], [{ ...PENDING_CREDENTIAL_REQUEST, kind: "launcher_credential" }]);
    await screen.findByText("Secret requests");
    expect(screen.queryByRole("link", { name: "Enter the code" })).toBeNull();
  });

  test("the Dismissed view draws the secret requests and no oldest wait", async () => {
    await draw("/?show=dismissed", ASKS, [], [PENDING_CREDENTIAL_REQUEST]);
    expect(await screen.findByText("Secret requests")).toBeDefined();
    expect(screen.queryByText(/^Oldest/)).toBeNull();
  });

  test("a list narrowed to an agent draws the secret requests and no oldest wait", async () => {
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
    expect(await screen.findByText("Secret requests")).toBeDefined();
    expect(screen.queryByText(/^Oldest/)).toBeNull();
    // Named as its ask wrote it, not by the address's id.
    expect(screen.getByText("No open asks from Release planner")).toBeDefined();
  });

  test("a row reads its stored markdown as plain words", async () => {
    await draw("/", [ask("marked", "Ship the **train** today?", { issue: undefined })], []);
    expect(await screen.findByText("Ship the train today?")).toBeDefined();
    expect(screen.queryByText(/\*\*/)).toBeNull();
  });

  test("an empty list says that nothing needs the reader", async () => {
    await draw("/", [], []);
    expect(await screen.findByText("Nothing needs you")).toBeDefined();
  });
});

describe("the new Inbox's search box", () => {
  const box = () => screen.getByRole("searchbox", { name: "Search asks" }) as HTMLInputElement;
  const where = () => moves.at(-1);
  const questions = () =>
    [...document.querySelectorAll("[data-slot=list-row]")].map((row) => row.textContent);

  test("INB-67 the header's box narrows the list as the reader types, and names what it finds and its cap", async () => {
    await draw("/");
    expect(box().closest("header")?.textContent).toContain("Inbox");
    expect(box().placeholder).toBe("Issue, title, question or author");
    expect(box().title).toBe(`At most ${SEARCH_QUERY_MAX} characters`);
    // The wide field, so the placeholder's four fields fit at a desktop's width.
    expect(box().closest("[data-slot=input-group]")?.classList.contains("w-64")).toBe(true);
    await screen.findByText("Which release path?");
    await userEvent.type(box(), "retry");
    expect(where()).toBe("/?q=retry");
    expect(questions()).toHaveLength(1);
    expect(questions()[0]).toContain("Is the retry fixed?");
    await userEvent.clear(box());
    expect(where()).toBe("/");
    expect(questions().length).toBeGreaterThan(1);
  });

  test("INB-68 every typed word must match, in any order and any case", async () => {
    await draw("/");
    await screen.findByText("Which release path?");
    await userEvent.type(box(), "FIXED Retry");
    expect(questions()).toHaveLength(1);
    expect(questions()[0]).toContain("Is the retry fixed?");
    // A word no field of the row holds.
    await userEvent.type(box(), " zebra");
    expect(questions()).toHaveLength(0);
  });

  test("INB-338 the search narrows only the rows: the credential requests stay", async () => {
    await draw("/", ASKS, [], [PENDING_CREDENTIAL_REQUEST]);
    await screen.findByRole("link", { name: /^Review on the broker/ });
    await userEvent.type(box(), "retry");
    expect(questions().filter((row) => row?.includes("Is the retry fixed?"))).toHaveLength(1);
    expect(questions().filter((row) => row?.includes("Which release path?"))).toHaveLength(0);
    expect(screen.getByRole("link", { name: /^Review on the broker/ })).toBeTruthy();
  });

  test("INB-12 the box shows the address's ?q= as it is, past the cap too", async () => {
    const long = "r".repeat(SEARCH_QUERY_MAX + 5);
    await draw(`/?q=${long}`);
    expect(box().value).toBe(long);
  });

  test("INB-18 a search writes over the address's entry, so Back does not walk back through its letters", async () => {
    await draw("/");
    await userEvent.type(box(), "ab");
    expect(where()).toBe("/?q=ab");
    settle(() => history.back?.());
    expect(where()).toBe("/?q=ab");
    expect(box().value).toBe("ab");
  });

  test("INB-71 a key that leaves the capped text as it is writes nothing to the address", async () => {
    const full = "r".repeat(SEARCH_QUERY_MAX);
    await draw(`/?q=${full}`);
    const before = moves.length;
    await userEvent.type(box(), "x");
    expect(moves.length).toBe(before);
    expect(box().value).toBe(full);
  });

  test("KC1 / moves the focus to the box and opens no palette", async () => {
    const opened: string[] = [];
    mounted.push(render(<ShellKeys opened={opened} />));
    await draw("/");
    press(appKeymap, "/");
    expect(document.activeElement).toBe(box());
    expect(opened).toEqual([]);
  });
});
