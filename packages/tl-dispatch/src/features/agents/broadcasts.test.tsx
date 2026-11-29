import { afterEach, expect, test } from "bun:test";
import { StateGlyph } from "@legion/ui/components/state-glyph";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http } from "msw";
import { renderToStaticMarkup } from "react-dom/server";
import { useLocation } from "react-router-dom";

import type {
  Agent,
  BroadcastExclusion,
  BroadcastRead,
  BroadcastRecipient,
  BroadcastSummary,
  Message,
} from "@/upstream/contract";
import { KeymapProvider } from "@/upstream/shell";
import { renderApp } from "../../../tests/app";
import { answerReads, json, waitFor } from "../../../tests/network";
import { answerRequests } from "../../../tests/upstream";
import { signedInClient } from "../../../tests/writes";
import { BroadcastPage } from "./broadcast-page";
import { BroadcastsPage } from "./broadcasts-page";

type Delivery = NonNullable<BroadcastRecipient["message"]["deliveries"]>[number];

const SESSION = "planner-session";
const ALICE = { id: "alice", kind: "user" } as const;

const PLANNER: Agent = {
  capabilities: ["steer"],
  dir: "/workspaces/planner",
  host: "build-host",
  last_activity: null,
  last_seen: Date.now(),
  machine_id: "build-host",
  open_asks: 0,
  roles: [],
  session_id: SESSION,
  state: "live",
  title: "Planner",
};

function summary(
  id: string,
  body: string,
  extra: Partial<BroadcastSummary> = {}
): BroadcastSummary {
  return {
    author: ALICE,
    body,
    created_at: new Date().toISOString(),
    delivery: "steer",
    id,
    recipients: 2,
    replies: 1,
    ...extra,
  };
}

function attempt(extra: Partial<Delivery>): Delivery {
  return {
    accepted_as: null,
    accepted_at: null,
    attempt: 1,
    created_at: new Date().toISOString(),
    delivery: "steer",
    duplicate: false,
    envelope_id: null,
    error: null,
    message_id: "message-1",
    reply_id: null,
    requested_by: null,
    session_id: SESSION,
    state: "sent",
    ...extra,
  };
}

function reply(id: string, body: string): Message {
  return {
    author: { id: SESSION, kind: "session" },
    body,
    broadcast_id: null,
    created_at: new Date().toISOString(),
    deleted_at: null,
    deleted_by: null,
    deliveries: [],
    edited_at: null,
    id,
    in_reply_to: "message-1",
    issue_key: null,
    reply_block: null,
    target: "user:alice",
  };
}

function broadcast(deliveries: Delivery[], replies: Message[] = []): BroadcastRead {
  return {
    author: ALICE,
    body: "Report **status**.",
    created_at: new Date().toISOString(),
    delivery: "steer",
    id: "broadcast-1",
    recipients: [
      {
        message: {
          author: ALICE,
          body: "Report **status**.",
          broadcast_id: "broadcast-1",
          created_at: new Date().toISOString(),
          deleted_at: null,
          deleted_by: null,
          deliveries,
          edited_at: null,
          id: "message-1",
          in_reply_to: null,
          issue_key: null,
          reply_block: null,
          target: `session:${SESSION}`,
        },
        replies,
        session_id: SESSION,
      },
    ],
  };
}

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
});

function Pages() {
  const { pathname } = useLocation();
  if (pathname === "/agents/broadcasts") return <BroadcastsPage />;
  return pathname.startsWith("/agents/broadcasts/") ? <BroadcastPage /> : null;
}

function Where() {
  const { pathname, search } = useLocation();
  return <output>{`${pathname}${search}`}</output>;
}
const where = () => screen.getByRole("status").textContent;

async function draw(
  path: string,
  {
    list = [],
    sent,
    state,
    unread = 0,
  }: {
    list?: readonly BroadcastSummary[];
    sent?: BroadcastRead | Response;
    state?: { excluded: readonly BroadcastExclusion[] };
    unread?: number;
  } = {}
) {
  answerReads(["/api/v1/agents"], () => json([PLANNER]));
  answerReads(["/api/v1/me/agents/state"], () => json({ [SESSION]: { unread_replies: unread } }));
  answerReads(["/api/v1/broadcasts"], () => json(list));
  answerReads(["/api/v1/broadcasts/:id"], () =>
    sent instanceof Response ? sent : json(sent ?? broadcast([]))
  );
  const client = signedInClient();
  mounted.push(
    renderApp(
      <KeymapProvider>
        <Pages />
        <Where />
      </KeymapProvider>,
      { path, client, state }
    )
  );
  await waitFor(() => client.isFetching() === 0);
}

test("each broadcast is a row that opens its page, with its answers and its sender's face", async () => {
  await draw("/agents/broadcasts", {
    list: [
      summary("broadcast-1", "Report status.\n\nThen stop."),
      summary("broadcast-2", "Rebase onto main.", {
        author: { id: SESSION, kind: "session" },
        delivery: "btw",
        recipients: 3,
        replies: 0,
      }),
    ],
  });
  const list = await screen.findByRole("list", { name: "Broadcasts" });
  const rows = [...list.querySelectorAll("[data-slot=list-row-content]")];
  expect(rows.map((row) => row.getAttribute("href"))).toEqual([
    "/agents/broadcasts/broadcast-1",
    "/agents/broadcasts/broadcast-2",
  ]);
  expect(rows[0]?.textContent).toContain("Report status.");
  expect(rows[0]?.textContent).not.toContain("Then stop.");
  expect(rows[0]?.textContent).toContain("1 of 2 answered");
  expect(rows[1]?.textContent).toContain("0 of 3 answered");
  // The sender is their face alone, beside the row's link, named by it and opening their page;
  // the mode is the peek's.
  const faces = [...list.querySelectorAll("[data-slot=list-row]")].map((row) =>
    within(row as HTMLElement).getByRole("link", { name: /^(alice|Planner)$/ })
  );
  expect(faces.some((face) => face.closest("[data-slot=list-row-content]") !== null)).toBe(false);
  expect(faces.map((face) => [face.getAttribute("aria-label"), face.getAttribute("href")])).toEqual(
    [
      ["alice", "/people/alice"],
      ["Planner", `/agents/${SESSION}/live`],
    ]
  );
  expect(rows[0]?.textContent).not.toContain("alice");
  expect(rows[1]?.textContent).not.toContain("BTW");
  // The face, then the time, as every row ends (LR2).
  for (const face of faces) {
    const time = face.closest("[data-slot=list-row]")?.querySelector("time");
    expect(time).not.toBeNull();
    expect(face.compareDocumentPosition(time as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
  }
});

test("each row leads with how far its answers came: a ring, a pie of the share, a check", async () => {
  await draw("/agents/broadcasts", {
    list: [
      summary("none", "None yet.", { recipients: 3, replies: 0 }),
      summary("third", "A third.", { recipients: 3, replies: 1 }),
      summary("half", "Half.", { recipients: 2, replies: 1 }),
      summary("most", "Most.", { recipients: 4, replies: 3 }),
      summary("nearly", "Nearly.", { recipients: 10, replies: 9 }),
      summary("all", "All.", { recipients: 2, replies: 2 }),
    ],
  });
  const list = await screen.findByRole("list", { name: "Broadcasts" });
  const glyphs = [...list.querySelectorAll("[data-slot=list-row]")].map((row) => {
    const glyph = row.querySelector("[data-slot=state-glyph]");
    // The wedge's drawing tells the four pies apart.
    return [
      glyph?.getAttribute("aria-label"),
      glyph?.getAttribute("data-kind"),
      glyph?.querySelector("path")?.getAttribute("d") ?? null,
    ];
  });
  expect(glyphs.map(([label, kind]) => [label, kind])).toEqual([
    ["Waiting: 0 of 3 answered", "empty"],
    ["Waiting: 1 of 3 answered", "pie"],
    ["Waiting: 1 of 2 answered", "pie"],
    ["Waiting: 3 of 4 answered", "pie"],
    ["Waiting: 9 of 10 answered", "pie"],
    ["All answered", "check"],
  ]);
  // A third is the quarter wedge, a half the half, three quarters the three, nine tenths the near-whole.
  const pie = (level: 1 | 2 | 3 | 4) =>
    renderToStaticMarkup(<StateGlyph label="" shape={{ kind: "pie", level }} />).match(
      / d="([^"]+)"/
    )?.[1];
  expect(glyphs.slice(1, 5).map(([, , d]) => d)).toEqual([pie(1), pie(2), pie(3), pie(4)]);
});

test("Broadcasts is Agents' second view: one title, and its tab current", async () => {
  await draw("/agents/broadcasts", { list: [summary("broadcast-1", "Report status.")] });
  expect(await screen.findByRole("heading", { level: 1, name: "Agents" })).toBeTruthy();
  const views = screen.getByRole("navigation", { name: "Agents views" });
  const tabs = within(views).getAllByRole("link");
  expect(tabs.map((tab) => [tab.textContent, tab.getAttribute("href")])).toEqual([
    ["Sessions", "/agents"],
    ["Broadcasts", "/agents/broadcasts"],
  ]);
  expect(tabs.map((tab) => tab.getAttribute("aria-current"))).toEqual([null, "page"]);
  await userEvent.click(tabs[0] as HTMLElement);
  expect(where()).toBe("/agents");
});

test("a list with no broadcast says that none has been sent", async () => {
  await draw("/agents/broadcasts");
  expect(await screen.findByText("No broadcast has been sent from Dispatch yet.")).toBeTruthy();
});

test("j moves the highlight and Enter opens the broadcast's page", async () => {
  await draw("/agents/broadcasts", { list: [summary("broadcast-1", "Report status.")] });
  await screen.findByRole("list", { name: "Broadcasts" });
  await userEvent.keyboard("j");
  const highlighted = document.querySelector("[data-slot=list-row][data-highlighted]");
  expect(highlighted?.textContent).toContain("Report status.");
  await userEvent.keyboard("{Enter}");
  expect(where()).toBe("/agents/broadcasts/broadcast-1");
});

test("the peek is in the address, titled as the page is, shows the message once and its facts, and Escape closes it", async () => {
  await draw("/agents/broadcasts?item=broadcast-1", {
    list: [summary("broadcast-1", "Report status.\n\n- one\n- two")],
  });
  const peek = await screen.findByTestId("broadcast-peek");
  expect(within(peek).getByRole("heading", { name: "Broadcast to 2 agents" })).toBeTruthy();
  expect(await within(peek).findAllByText("Report status.")).toHaveLength(1);
  expect(within(peek).getByText("1 of 2 answered")).toBeTruthy();
  // The message draws once the Markdown engine, which loads lazily, is in.
  const items = await within(peek).findAllByRole("listitem");
  expect(items.map((item) => item.textContent)).toEqual(["one", "two"]);
  const current = document.querySelector('[data-slot=list-row][aria-current="true"]');
  expect(current?.textContent).toContain("Report status.");
  await userEvent.keyboard("{Escape}");
  expect(where()).toBe("/agents/broadcasts");
  expect(screen.queryByTestId("broadcast-peek")).toBeNull();
});

test("a broadcast's page holds its message, and its recipient's answer, which it marks read", async () => {
  const marked: string[] = [];
  answerRequests(
    http.put(`/api/v1/me/agents/${SESSION}/state`, async ({ request }) => {
      marked.push(await request.text());
      return json({ unread_replies: 0 });
    })
  );
  await draw("/agents/broadcasts/broadcast-1", {
    sent: broadcast([attempt({ state: "sent" })], [reply("reply-1", "All **green**.")]),
    unread: 1,
  });
  expect(await screen.findByRole("heading", { name: "Broadcast to 1 agent" })).toBeTruthy();
  const page = screen.getByTestId("broadcast-page");
  expect((await within(page).findByText("status")).tagName).toBe("STRONG");
  const recipient = within(page).getByTestId("broadcast-recipient");
  // One head line names the session, which it opens, and says what became of its copy; the
  // session's own answer follows with no line of its own.
  const sessions = within(recipient).getAllByRole("link", { name: /Planner/ });
  expect(sessions.map((link) => link.getAttribute("href"))).toEqual([`/agents/${SESSION}/live`]);
  expect((await within(recipient).findByText("green")).tagName).toBe("STRONG");
  const head = recipient.querySelector("[data-slot=list-row]");
  expect(head?.textContent).toStartWith("PlannerAnswered");
  expect(recipient.textContent?.split("Planner")).toHaveLength(2);
  expect(within(recipient).queryByRole("button")).toBeNull();
  await waitFor(() => marked.length === 1);
  expect(marked[0]).toContain("reply-1");
});

test("a failed copy offers Retry and the other modes, and Retry sends it again", async () => {
  const sends: { url: string; body: unknown }[] = [];
  answerRequests(
    http.post("/api/v1/messages/:id/deliveries", async ({ request }) => {
      sends.push({ url: request.url, body: await request.json() });
      return json(attempt({ attempt: 2 }));
    })
  );
  await draw("/agents/broadcasts/broadcast-1", {
    sent: broadcast([attempt({ state: "failed", error: "the session ended" })]),
  });
  const recipient = await screen.findByTestId("broadcast-recipient");
  expect(recipient.textContent).toContain("Failed: the session ended");
  const buttons = within(recipient).getAllByRole("button");
  expect(buttons.map((button) => button.textContent)).toEqual(["Retry", "Use BTW instead"]);
  // Below 1280 px each keeps its drawn height; the finger's 44 px is a box around it.
  expect(buttons.map((button) => button.hasAttribute("data-hit-area"))).toEqual([true, true]);
  // The session takes no BTW, so that send is offered with why it cannot be made.
  expect(buttons[1]?.hasAttribute("disabled")).toBe(true);
  expect(recipient.textContent).toContain("Planner does not support BTW.");
  await userEvent.click(buttons[0] as HTMLElement);
  await waitFor(() => sends.length === 1);
  expect(sends[0]?.url).toEndWith("/api/v1/messages/message-1/deliveries");
  expect(sends[0]?.body).toEqual({ delivery: "steer" });
});

test("a copy still going out offers nothing to send again", async () => {
  await draw("/agents/broadcasts/broadcast-1", {
    sent: broadcast([attempt({ state: "pending" })]),
  });
  const recipient = await screen.findByTestId("broadcast-recipient");
  expect(recipient.querySelector("[data-slot=list-row]")?.textContent).toContain("Sending");
  expect(within(recipient).queryByRole("button")).toBeNull();
});

test("the sessions a send left out are said once, as the composer hands them over", async () => {
  await draw("/agents/broadcasts/broadcast-1", {
    state: {
      excluded: [
        { reason: "the session is not live", session_id: "x".repeat(16), title: "Tester" },
      ],
    },
  });
  const line = await screen.findByText(/Nothing was sent to them\.$/);
  expect(line.textContent).toContain("Tester");
  expect(line.textContent).toContain("the session is not live");
});

test("a broadcast that reached nobody says so", async () => {
  await draw("/agents/broadcasts/broadcast-1", { sent: { ...broadcast([]), recipients: [] } });
  expect(await screen.findByText("This broadcast reached no agent.")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Broadcast to 0 agents" })).toBeTruthy();
});

test("a broadcast that cannot be read says so", async () => {
  await draw("/agents/broadcasts/missing", {
    sent: json({ code: "NOT_FOUND", error: "no such broadcast" }, 404),
  });
  expect(await screen.findByText("Could not load this broadcast.")).toBeTruthy();
});
