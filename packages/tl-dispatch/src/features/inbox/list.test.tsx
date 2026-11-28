import { afterEach, describe, expect, test } from "bun:test";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { useInboxPreview } from "@/stores/inbox-preview";
import type { CredentialPendingRow, InboxRow, MyReplyRow } from "@/upstream/contract";
import { appKeymap } from "@/upstream/keys";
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
import { answerReads, json, readFailed, readRefused, waitFor } from "../../../tests/network";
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
  requests: CredentialPendingRow[] = []
) {
  return drawAnswered(path, {
    inbox: () => asks,
    replies: () => threads,
    credentialRequests: () => requests,
  });
}

/** The new Inbox at `path`, its reads answered by `answers`; gives back the reads it asked and
 *  its client. */
async function drawAnswered(path: string, answers: Parameters<typeof inboxReads>[0]) {
  const { asked } = answerReads(INBOX_READS, inboxReads(answers));
  // Upstream's credential section asks whether the machine code page exists.
  answerReads(["/api/v1/credentials/capabilities"], () => json({ machine_code_page: false }));
  const client = signedInClient();
  useInboxPreview.getState().turn(true);
  mounted.push(renderApp(<InboxPage />, { path, client }));
  await screen.findByRole("heading", { name: "Inbox" });
  // Every read lands inside `act`.
  await waitFor(() => client.isFetching() === 0);
  return { asked, client };
}

/** The list's failed state; throws, as `getBy` does, if it draws none. */
const listFailure = () => {
  const failure = document.querySelector<HTMLElement>('[data-slot="error-state"]');
  if (failure === null) throw new Error("the list drew no failure");
  return failure;
};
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
    await userEvent.click(within(failure).getByRole("button", { name: "Retry" }));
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
    const retry = within(listFailure()).getByRole("button", { name: "Retry" });
    expect(retry.getAttribute("aria-busy")).toBeNull();
  });

  test("Retry shows busy while a read it asks is out, and a second press asks nothing more", async () => {
    let held = false;
    const { asked } = await drawAnswered("/", {
      inbox: () => readRefused(403),
      replies: () => (held ? undefined : readFailed()),
    });
    held = true;
    const retry = () => within(listFailure()).getByRole("button", { name: "Retry" });
    await userEvent.click(retry());
    await waitFor(() => retry().getAttribute("aria-busy") === "true");
    const before = requestsTo(asked, "/api/v1/me/replies");
    await userEvent.click(retry());
    await settle(async () => {});
    expect(requestsTo(asked, "/api/v1/me/replies")).toBe(before);
  });

  test("a Retry answered by a refusal hands its focus to the failure's title", async () => {
    let threadsDown = true;
    await drawAnswered("/", {
      inbox: () => readRefused(403),
      replies: () => (threadsDown ? readFailed() : [UNREAD_THREAD]),
    });
    const retry = within(listFailure()).getByRole("button", { name: "Retry" });
    threadsDown = false;
    await userEvent.click(retry);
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
