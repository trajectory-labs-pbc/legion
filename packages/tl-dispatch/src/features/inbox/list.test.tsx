import { afterEach, describe, expect, test } from "bun:test";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { useInboxPreview } from "@/stores/inbox-preview";
import type { CredentialPendingRow, InboxRow, MyReplyRow } from "@/upstream/contract";
import { appKeymap } from "@/upstream/keys";
import { renderApp } from "../../../tests/app";
import {
  INBOX_ASKS,
  INBOX_READS,
  inboxReads,
  PENDING_CREDENTIAL_REQUEST,
  UNREAD_THREAD,
} from "../../../tests/inbox";
import { press } from "../../../tests/keymap";
import type { Move } from "../../../tests/navigation";
import { answerReads, json, waitFor } from "../../../tests/network";
import { settle } from "../../../tests/react";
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
});

async function draw(
  path: string,
  asks: InboxRow[] = ASKS,
  threads: MyReplyRow[] = [UNREAD_THREAD],
  requests: CredentialPendingRow[] = [],
  move?: Move
) {
  answerReads(
    INBOX_READS,
    inboxReads({ inbox: () => asks, replies: () => threads, credentialRequests: () => requests })
  );
  // Upstream's credential section asks whether the machine code page exists.
  answerReads(["/api/v1/credentials/capabilities"], () => json({ machine_code_page: false }));
  const client = signedInClient();
  useInboxPreview.getState().turn(true);
  mounted.push(renderApp(<InboxPage />, { path, client, move }));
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
      expect(
        firstGroup ? part.compareDocumentPosition(firstGroup) & Node.DOCUMENT_POSITION_FOLLOWING : 0
      ).toBeTruthy();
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

  test("ES5 a sort or a field filter change keeps the rows, ready in the commit of each change", async () => {
    const move: Move = {};
    // Newer than the reader's high ask and less urgent, so the sort moves it below that ask.
    const later = ask("later", "Is the note ready?", {
      urgency: "low",
      created_at: "2026-11-26T08:00:00Z",
    });
    await draw("/", [...ASKS, later], [UNREAD_THREAD], [], move);
    await screen.findByText("Which release path?");
    const state = () =>
      screen
        .getByText("Which release path?")
        .closest('[data-slot="read-boundary"]')
        ?.getAttribute("data-state");
    const before = (first: string, second: string) =>
      (screen.getByText(first).compareDocumentPosition(screen.getByText(second)) &
        Node.DOCUMENT_POSITION_FOLLOWING) !==
      0;
    /** In the same commit as a move: the rows are there and the list is ready. */
    const ready = () => {
      expect(state()).toBe("ready");
      expect(screen.queryByRole("status", { name: "Loading your inbox" })).toBeNull();
    };
    expect(before("Is the note ready?", "Which release path?")).toBe(true);
    act(() => move.to?.("/?sort=urgency"));
    ready();
    expect(before("Which release path?", "Is the note ready?")).toBe(true);
    act(() => move.to?.("/?sort=urgency&urgency=high"));
    ready();
    // The filter took out the rows it excludes.
    expect(screen.queryByText("Is the retry fixed?")).toBeNull();
    expect(screen.queryByText("Is the note ready?")).toBeNull();
    // Another person's list, from the asks already held.
    act(() => move.to?.("/?sort=urgency&assignee=someone"));
    expect(
      screen
        .getByText("Who reviews the docs?")
        .closest('[data-slot="read-boundary"]')
        ?.getAttribute("data-state")
    ).toBe("ready");
    expect(screen.queryByText("Which release path?")).toBeNull();
  });

  test("an empty list says that nothing needs the reader", async () => {
    await draw("/", [], []);
    expect(await screen.findByText("Nothing needs you")).toBeDefined();
  });
});
