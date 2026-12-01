import { afterEach, beforeAll, describe, expect, jest, test } from "bun:test";
import type { QueryClient } from "@tanstack/react-query";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { useState } from "react";

import type { ThreadComment, Thread as ThreadModel } from "@/data/margin";
import { userPreferenceStorageKey } from "@/upstream/data-hooks";
import { KeymapProvider, MarginProvider } from "@/upstream/shell";
import { renderApp } from "../../../tests/app";
import { answerReads, json, waitFor } from "../../../tests/network";
import {
  answerRequests,
  dwellOn,
  installIntersectionObserver,
  marginComment,
  seedUnread,
  warmMarkdownRenderer,
} from "../../../tests/upstream";
import { signedInClient } from "../../../tests/writes";
import { Thread, type ThreadProps } from "./thread";

beforeAll(async () => {
  await warmMarkdownRenderer();
});

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  window.localStorage.clear();
});

const NOW = new Date("2026-09-10T01:00:00Z");

/** Where CORE-1's thread sits on the spec's words. */
const ANCHOR = {
  artifact_id: "artifact-1",
  block_id: null,
  mark_id: "m-1",
  orphaned: false,
  quote: "selected text",
  version: 1,
};

/** A post of CORE-1's thread `root-1`, by alice; `fields` change any of it. */
function post(id: string, body: string, at: string, fields: Partial<ThreadComment> = {}) {
  return {
    ...marginComment,
    anchor: ANCHOR,
    body,
    created_at: at,
    id,
    ...fields,
  } satisfies ThreadComment;
}

const root = post("root-1", "Root comment", "2026-09-10T00:00:00Z");
const reply = post("reply-1", "First reply", "2026-09-10T00:01:00Z", {
  anchor: null,
  reply_to: root.id,
});

function thread(fields: Partial<ThreadModel> = {}): ThreadModel {
  return {
    anchor: root.anchor,
    key: root.id,
    lastReplyAt: reply.created_at,
    replies: [reply],
    resolved: false,
    root: { comment: root, kind: "comment" },
    ...fields,
  };
}

type Overrides = Partial<ThreadProps>;

/** What the margin hands the thread: its data and its props. A redraw sets it. */
interface Drawn {
  thread: ThreadModel;
  overrides: Overrides;
}

/** The thread as the margin holds it: the open editor is the margin's, which this owns, and
 *  `redraw.current` draws it with new data in the same tree. */
function Held({
  initial,
  redraw,
}: {
  initial: Drawn;
  redraw: { current?: (next: Drawn) => void };
}) {
  const [drawn, setDrawn] = useState(initial);
  const [editing, setEditing] = useState<string>();
  redraw.current = setDrawn;
  const props = propsOf(drawn.thread, drawn.overrides);
  return (
    <Thread
      {...props}
      editingCommentId={props.editingCommentId ?? editing}
      onEditingChange={(id) => {
        setEditing(id);
        props.onEditingChange(id);
      }}
    />
  );
}

function propsOf(current: ThreadModel, overrides: Overrides): ThreadProps {
  return {
    actionFailure: undefined,
    artifactSlug: "spec",
    editingCommentId: undefined,
    expanded: true,
    hovered: false,
    isClosed: false,
    now: NOW,
    onAction: () => {},
    onEdit: async () => undefined,
    onEditingChange: () => {},
    onRetryAction: () => {},
    onSelect: () => {},
    onToggle: () => {},
    owner: { key: "CORE-1", kind: "issue" },
    pendingAction: false,
    replyMutationKey: ["margin-reply", current.key],
    savingCommentEditId: undefined,
    selected: false,
    thread: current,
    viewerLogin: "alice",
    ...overrides,
  };
}

/** Lets the reads a drawing starts land, inside act. */
const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

/** Draws `current` alone, and gives back a way to draw it again with new data. */
function drawNow(
  current = thread(),
  overrides: Overrides = {},
  client: QueryClient = signedInClient()
) {
  const redraw: { current?: (next: Drawn) => void } = {};
  const view = renderApp(
    <KeymapProvider>
      <MarginProvider>
        <Held initial={{ overrides, thread: current }} redraw={redraw} />
      </MarginProvider>
    </KeymapProvider>,
    { client }
  );
  mounted.push(view);
  return {
    card: () => screen.getByTestId(`margin-comment-${current.key}`),
    client,
    redraw: async (next: ThreadModel, more: Overrides = {}) => {
      act(() => redraw.current?.({ overrides: { ...overrides, ...more }, thread: next }));
      await settle();
    },
  };
}

/** Draws `current` alone once its reads have landed. */
async function draw(current = thread(), overrides: Overrides = {}, client?: QueryClient) {
  const drawn = drawNow(current, overrides, client);
  await settle();
  return drawn;
}

/** A post's blocks, which the editor reads before it saves: none, as an unindexed comment. */
function answerBlocks(comment: ThreadComment = root) {
  answerReads([`/api/v1/comments/${comment.id}/blocks`], () =>
    json({
      blocks: [],
      indexed: false,
      item: {
        changed_at: null,
        changed_by: null,
        id: comment.id,
        issue_key: "CORE-1",
        kind: "comment",
        made_at: comment.created_at,
        made_by: comment.author,
        parent: null,
        parent_version: null,
      },
    })
  );
}

/** Each POST of a reply, its path and its body; Dispatch answers each with the reply. */
function answerReplies() {
  const posts: { path: string; body: unknown }[] = [];
  answerRequests(
    http.post("/api/v1/issues/:key/comments", async ({ request }) => {
      posts.push({ body: await request.json(), path: new URL(request.url).pathname });
      return HttpResponse.json({ ...reply, id: "reply-2" });
    }),
    http.post("/api/v1/artifacts/:id/comments", async ({ request }) => {
      posts.push({ body: await request.json(), path: new URL(request.url).pathname });
      return HttpResponse.json({ ...reply, id: "reply-2" });
    })
  );
  return posts;
}

type User = ReturnType<typeof userEvent.setup>;

/** Opens each post's More menu in turn, the thread's first, and names what each offers. */
async function menus(user: User): Promise<string[][]> {
  const offered: string[][] = [];
  for (const trigger of screen.queryAllByRole("button", { name: "More actions" })) {
    await user.click(trigger);
    const menu = await screen.findByRole("menu");
    offered.push(
      within(menu)
        .getAllByRole("menuitem")
        .map((item) => item.textContent ?? "")
    );
    await user.keyboard("{Escape}");
    await waitFor(() => screen.queryByRole("menu") === null);
  }
  return offered;
}

/** How many posts' More menus offer Edit. */
const edits = async (user: User) =>
  (await menus(user)).filter((items) => items.includes("Edit")).length;

/** Picks `name` in the More menu of the `index`th post, the thread's root first. */
async function pick(user: User, name: string, index = 0) {
  const trigger = screen.getAllByRole("button", { name: "More actions" }).at(index);
  if (trigger === undefined) throw new Error("no More actions");
  await user.click(trigger);
  await user.click(await screen.findByRole("menuitem", { name }));
}

const browserClipboard = navigator.clipboard;
afterEach(() => {
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: browserClipboard });
});

/** A clipboard whose writes `write` answers, until the test ends. It goes in after
 *  user-event's setup, which puts its own in. */
function clipboard(write: (text: string) => Promise<void> = async () => {}) {
  const written: string[] = [];
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: (text: string) => {
        written.push(text);
        return write(text);
      },
    },
  });
  return written;
}

describe("a closed thread", () => {
  test("MRG-92 a closed thread shows its words, a two-line preview of its root, and · edited when the root was edited", async () => {
    const { card, redraw } = await draw(thread(), { expanded: false });
    await within(card()).findByText("Root comment");
    expect(card().textContent).toContain("selected text");
    expect(card().textContent).not.toContain("edited");
    const edited = post(root.id, "Root comment", root.created_at, {
      edited_at: "2026-09-10T00:04:00Z",
    });
    await redraw(thread({ root: { comment: edited, kind: "comment" } }));
    await waitFor(() => card().textContent?.includes("Root comment · edited") === true);
  });

  test("MRG-93 a closed thread with replies says how many and when the last came", async () => {
    const second = post("reply-2", "Second", "2026-09-10T00:30:00Z", {
      anchor: null,
      reply_to: root.id,
    });
    const { card, redraw } = await draw(thread(), { expanded: false });
    expect(card().textContent).toContain("1 reply · last reply");
    await redraw(thread({ lastReplyAt: second.created_at, replies: [reply, second] }));
    expect(card().textContent).toContain("2 replies · last reply");
    expect(card().textContent).toContain("2 replies · last reply 30m");
  });

  test("MRG-94 a closed thread's preview puts a body of only a list on one line", async () => {
    const list = post(root.id, "- first\n- second", root.created_at);
    const { card } = await draw(thread({ replies: [], root: { comment: list, kind: "comment" } }), {
      expanded: false,
    });
    const preview = await within(card()).findByText("first second");
    expect(preview.querySelector("ul")).toBeNull();
  });

  test("MRG-95 pressing a closed thread opens it", async () => {
    const user = userEvent.setup();
    const onToggle = jest.fn();
    const { card } = await draw(thread(), { expanded: false, onToggle });
    await user.click(within(card()).getByRole("button", { name: /Root comment/ }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});

describe("an open thread", () => {
  test("MRG-96 an open thread shows its words, its root as Markdown, a quiet byline, and each post's More menu", async () => {
    const user = userEvent.setup();
    const bold = post(root.id, "Root **comment**", root.created_at, {
      edited_at: "2026-09-10T00:04:00Z",
    });
    const { card } = await draw(thread({ root: { comment: bold, kind: "comment" } }));
    expect(card().textContent).toContain("selected text");
    expect((await within(card()).findByText("comment")).tagName).toBe("STRONG");
    const byline = within(card()).getAllByRole("link", { name: "alice" }).at(0)?.closest("p");
    expect(byline?.textContent?.endsWith("1 hour agoedited")).toBe(true);
    expect(byline?.querySelector("button")).toBeNull();
    const menu = ["Edit", "Copy link", "Copy reference"];
    expect(await menus(user)).toEqual([menu, menu]);
  });

  test("Copy link and Copy reference put the post's address on the clipboard", async () => {
    const user = userEvent.setup();
    await draw();
    const written = clipboard();
    await pick(user, "Copy link");
    await pick(user, "Copy reference", 1);
    await waitFor(() => written.length === 2);
    expect(written).toEqual([
      `${window.location.origin}/issues/CORE-1/comments/root-1`,
      "dispatch://CORE-1/comment/reply-1",
    ]);
  });

  test("MRG-97 an agent that wrote or resolved a thread links to its live conversation", async () => {
    answerReads(["/api/v1/agents"], () => json([]));
    const onSelect = jest.fn();
    const user = userEvent.setup();
    const agent = {
      id: "worker-session",
      kind: "session" as const,
      origin: { session_title: "Implementer" },
      service: "system:serviceaccount:legion:legion-worker",
    };
    const byAgent = post(root.id, "Root comment", root.created_at, {
      author: agent,
      resolved: true,
      resolved_at: "2026-09-10T00:02:00Z",
      resolved_by: agent,
    });
    const { card } = await draw(
      thread({ replies: [], resolved: true, root: { comment: byAgent, kind: "comment" } }),
      { onSelect }
    );
    const byline = card().querySelector('[data-slot="thread-byline"]');
    const resolvedLine = within(card()).getByText(/Resolved by/);
    const links = [byline, resolvedLine].map((line) => line?.querySelector("a"));
    expect(links.map((link) => link?.getAttribute("href"))).toEqual([
      "/agents/worker-session/live",
      "/agents/worker-session/live",
    ]);
    const first = links.at(0);
    if (first === null || first === undefined) throw new Error("no link");
    await user.click(first);
    expect(onSelect).not.toHaveBeenCalled();
  });

  test("MRG-98 inline code is code, and a comment naming several references shows a card for each", async () => {
    answerReads(["/api/v1/issues/CORE-2/summary", "/api/v1/issues/CORE-3/summary"], (url) => {
      const key = new URL(url).pathname.split("/").at(4) ?? "";
      return json({
        documents: [],
        key,
        project: "CORE",
        status: "in_progress",
        title: key === "CORE-2" ? "The other issue" : "The third issue",
      });
    });
    const code = post("root-1", "Run `npm install` first.", root.created_at);
    const first = await draw(thread({ root: { comment: code, kind: "comment" } }));
    expect((await within(first.card()).findByText("npm install")).tagName).toBe("CODE");
    const refs = post(root.id, "dispatch://CORE-2 dispatch://CORE-3", root.created_at);
    await first.redraw(thread({ replies: [], root: { comment: refs, kind: "comment" } }));
    const cards = await within(first.card()).findByRole("region", { name: "References" });
    await within(cards).findByText("The other issue");
    await within(cards).findByText("The third issue");
    expect(
      within(cards)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"))
    ).toEqual(["/issues/CORE-2", "/issues/CORE-3"]);
  });

  test("MRG-99 the replies are one flat list under the root", async () => {
    const nested = post("reply-2", "Nested", "2026-09-10T00:02:00Z", {
      anchor: null,
      reply_to: reply.id,
    });
    const { card } = await draw(thread({ replies: [reply, nested] }));
    const replies = within(card()).getByRole("list", { name: "Replies" });
    await within(replies).findByText("Nested");
    expect(within(replies).getAllByRole("listitem").length).toBe(2);
    expect(replies.querySelector("ol ol, li li")).toBeNull();
  });

  test("MRG-100 a reply that quotes a passage names its author, or says it was removed", async () => {
    const bob = { id: "bob", kind: "user" } as const;
    const passage = {
      block_id: "b2",
      node: "comment/reply-1#b2",
      ref: "dispatch://CORE-1/comment/reply-1#b-b2",
      removed: false,
      text: "Beta.",
    };
    const quoted = post("reply-1", "Alpha.\n\nBeta.", "2026-09-10T00:01:00Z", {
      anchor: null,
      author: bob,
      reply_to: root.id,
    });
    const quoting = post("reply-2", "Yes to that.", "2026-09-10T00:02:00Z", {
      anchor: null,
      reply_block: passage,
      reply_to: root.id,
    });
    const toRemoved = post("reply-3", "And that?", "2026-09-10T00:03:00Z", {
      anchor: null,
      reply_block: { ...passage, block_id: "b1", node: "comment/root-1#b1", removed: true },
      reply_to: root.id,
    });
    await draw(thread({ replies: [quoted, quoting, toRemoved] }));
    const row = async (body: string) => (await screen.findByText(body)).closest("li");
    const yes = await row("Yes to that.");
    await waitFor(() => yes?.textContent?.includes("Replying to bob's passage — Beta.") === true);
    expect((await row("And that?"))?.textContent).toContain(
      "Replying to alice's passage — This passage was removed."
    );
    expect((await row("Alpha."))?.textContent).not.toContain("Replying to");
  });

  test("MRG-101 the reply box's quote of the root marks an edited root edited, and a standing one not", async () => {
    const edited = post(root.id, "Root comment", root.created_at, {
      edited_at: "2026-09-10T00:04:00Z",
    });
    const { redraw } = await draw(thread({ root: { comment: edited, kind: "comment" } }));
    expect(screen.getByRole("form", { name: "Comment composer" }).textContent).toContain(
      "Replying to alice · edited"
    );
    await redraw(thread());
    const composer = screen.getByRole("form", { name: "Comment composer" });
    expect(composer.textContent).toContain("Replying to alice");
    expect(composer.textContent).not.toContain("edited");
  });

  test("MRG-102 the reply box sits beside the newest message, in either order the reader reads", async () => {
    const second = post("reply-2", "Second reply", "2026-09-10T00:02:00Z", {
      anchor: null,
      reply_to: root.id,
    });
    const seen: { order: string; replies: string[]; composerFirst: boolean }[] = [];
    for (const order of ["oldest", "newest"] as const) {
      window.localStorage.setItem(userPreferenceStorageKey("reader", "inbox.thread-order"), order);
      await draw(thread({ replies: [reply, second] }));
      const replies = await screen.findByRole("list", { name: "Replies" });
      await within(replies).findByText("Second reply");
      const composer = screen.getByRole("form", { name: "Comment composer" });
      seen.push({
        composerFirst:
          (replies.compareDocumentPosition(composer) & Node.DOCUMENT_POSITION_PRECEDING) !== 0,
        order,
        replies: Array.from(replies.querySelectorAll("li"), (item) =>
          item.textContent?.includes("Second") === true ? "second" : "first"
        ),
      });
      for (const view of mounted.splice(0)) view.unmount();
    }
    expect(seen).toEqual([
      { composerFirst: false, order: "oldest", replies: ["first", "second"] },
      { composerFirst: true, order: "newest", replies: ["second", "first"] },
    ]);
  });

  test("MRG-103 Ctrl+Enter sends the reply to the root, at the issue's route or the document's", async () => {
    const user = userEvent.setup();
    const posts = answerReplies();
    await draw();
    await user.click(screen.getByLabelText("Reply"));
    await user.paste("Second reply");
    await user.keyboard("{Control>}{Enter}{/Control}");
    await waitFor(() => posts.length === 1);
    for (const view of mounted.splice(0)) view.unmount();
    const onDocument = post("doc-root", "On the document", root.created_at, { issue_key: null });
    await draw(thread({ key: onDocument.id, root: { comment: onDocument, kind: "comment" } }), {
      owner: { artifactId: "art-1", kind: "document", project: "CORE", slug: "design-notes" },
    });
    await user.click(screen.getByLabelText("Reply"));
    await user.paste("On the page");
    await user.keyboard("{Control>}{Enter}{/Control}");
    await waitFor(() => posts.length === 2);
    expect(posts).toEqual([
      { body: { body: "Second reply", reply_to: root.id }, path: "/api/v1/issues/CORE-1/comments" },
      {
        body: { body: "On the page", reply_to: "doc-root" },
        path: "/api/v1/artifacts/art-1/comments",
      },
    ]);
  });

  test("MRG-104 Escape in an empty reply box, or Cancel reply, closes the thread", async () => {
    const user = userEvent.setup();
    const onToggle = jest.fn();
    await draw(thread(), { onToggle });
    await user.click(screen.getByLabelText("Reply"));
    await user.keyboard("{Escape}");
    expect(onToggle).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Cancel reply" }));
    expect(onToggle).toHaveBeenCalledTimes(2);
  });
});

describe("reading a thread", () => {
  /** CORE-1's root-1 thread, unread for alice, with time and the screen in the test's hands. */
  function unread(expanded: boolean) {
    jest.useFakeTimers();
    const marks: string[] = [];
    answerRequests(
      http.put("/api/v1/me/threads/:id/read", async ({ params, request }) => {
        marks.push(`${String(params.id)} ${JSON.stringify(await request.json())}`);
        return new HttpResponse(null, { status: 204 });
      })
    );
    const seen = installIntersectionObserver();
    const client = signedInClient();
    seedUnread(client, { issue: "CORE-1" }, [root.id]);
    const drawn = drawNow(thread(), { expanded }, client);
    return { ...drawn, marks, seen };
  }

  afterEach(() => {
    jest.useRealTimers();
  });

  test("MRG-105 an open thread is read once its newest reply has been on screen; a closed one marks nothing", async () => {
    const open = unread(true);
    try {
      const newest = (await screen.findByText("First reply")).closest("li");
      if (newest === null) throw new Error("no reply row");
      expect(open.seen.observed()).toEqual([newest]);
      await dwellOn(open.seen, newest);
      expect(open.marks).toEqual([`root-1 {"read_through":"${reply.created_at}"}`]);
    } finally {
      open.seen.restore();
    }
    for (const view of mounted.splice(0)) view.unmount();
    const closed = unread(false);
    try {
      expect(closed.seen.observed().length).toBe(0);
      await dwellOn(closed.seen, closed.card());
      expect(closed.marks).toEqual([]);
    } finally {
      closed.seen.restore();
    }
  });
});

describe("a post whose words or body are gone", () => {
  test("MRG-106 a comment whose words changed says so and links to the text it was made on", async () => {
    const user = userEvent.setup();
    const orphan = post(root.id, "Root comment", root.created_at, {
      anchor: { ...ANCHOR, orphaned: true, version: 3 },
    });
    const { card } = await draw(thread({ root: { comment: orphan, kind: "comment" } }));
    expect(card().textContent).toContain("Text changed. View original text");
    const link = within(card()).getByRole("link", { name: "View original text" });
    expect(link.getAttribute("href")).toBe("/issues/CORE-1/artifacts/spec?v=3&comment=root-1");
    await user.click(link);
  });

  const deleted = {
    deleted_at: "2026-09-10T00:05:00Z",
    deleted_by: { id: "alice", kind: "user" },
  } as const;

  test("MRG-107 a deleted comment reads as deleted where its body was, and its reply keeps its text", async () => {
    const gone = post(root.id, root.body, root.created_at, deleted);
    const { card } = await draw(thread({ root: { comment: gone, kind: "comment" } }));
    expect(within(card()).getByText(/Deleted by/).textContent).toContain("alice");
    await within(card()).findByText("First reply");
    expect(card().textContent).not.toContain("Root comment");
  });

  test("MRG-108 a deleted comment has no Edit and no reply box; a live reply under it keeps Edit", async () => {
    const user = userEvent.setup();
    const gone = post(root.id, "", root.created_at, deleted);
    const first = await draw(thread({ root: { comment: gone, kind: "comment" } }));
    expect((await menus(user)).map((items) => items.includes("Edit"))).toEqual([false, true]);
    expect(screen.queryByRole("form", { name: "Comment composer" })).toBeNull();
    const goneReply = post(reply.id, "", reply.created_at, {
      ...deleted,
      anchor: null,
      reply_to: root.id,
    });
    await first.redraw(thread({ replies: [goneReply] }));
    expect((await menus(user)).map((items) => items.includes("Edit"))).toEqual([true, false]);
    expect(screen.getByRole("form", { name: "Comment composer" })).toBeDefined();
  });
});

describe("what a reader may do", () => {
  test("MRG-110 on a closed issue a thread still takes a reply, but offers no Resolve, Reopen, Edit, Accept or Reject", async () => {
    const user = userEvent.setup();
    const posts = answerReplies();
    const suggestion = post(root.id, "Suggested replacement.", root.created_at, {
      suggestion: { accepted: null, replace_with: "chosen text" },
    });
    const { redraw } = await draw(thread({ root: { comment: suggestion, kind: "comment" } }), {
      isClosed: true,
    });
    const names = ["Resolve thread", "Reopen thread", "Accept suggestion", "Reject suggestion"];
    for (const name of names) expect(screen.queryByRole("button", { name })).toBeNull();
    expect(await edits(user)).toBe(0);
    await redraw(thread({ resolved: true }), { isClosed: true });
    expect(screen.queryByRole("button", { name: "Reopen thread" })).toBeNull();
    await user.click(screen.getByLabelText("Reply"));
    await user.paste("Still here");
    await user.keyboard("{Control>}{Enter}{/Control}");
    await waitFor(() => posts.length === 1);
  });

  test("MRG-111 the author of a comment sees Edit on it, and another reader does not", async () => {
    const user = userEvent.setup();
    const { redraw } = await draw();
    expect(await edits(user)).toBe(2);
    await redraw(thread(), { viewerLogin: "bob" });
    expect(await menus(user)).toEqual([
      ["Copy link", "Copy reference"],
      ["Copy link", "Copy reference"],
    ]);
  });

  test("MRG-112 Edit opens an editor whose Save sends the new body, and the comment is then marked edited", async () => {
    const user = userEvent.setup();
    answerBlocks();
    const saved: string[] = [];
    const { card, redraw } = await draw(thread(), {
      onEdit: async (id, body) => {
        saved.push(`${id}: ${body}`);
      },
    });
    await pick(user, "Edit");
    await user.click(screen.getByLabelText("Edit comment"));
    await user.keyboard("{Control>}a{/Control}");
    await user.paste("Updated root");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => saved.length === 1);
    expect(saved).toEqual(["root-1: Updated root"]);
    const updated = post(root.id, "Updated root", root.created_at, {
      edited_at: "2026-09-10T00:02:00Z",
    });
    await redraw(thread({ root: { comment: updated, kind: "comment" } }));
    await within(card()).findByText("Updated root");
    const byline = within(card()).getAllByRole("link", { name: "alice" }).at(0)?.closest("p");
    expect(byline?.textContent?.endsWith("edited")).toBe(true);
  });

  test("a reply's own More menu edits that reply, and the thread's opens a closed thread to edit", async () => {
    const user = userEvent.setup();
    const onToggle = jest.fn();
    answerBlocks(reply);
    const { redraw } = await draw();
    await pick(user, "Edit", 1);
    expect(screen.getByLabelText<HTMLTextAreaElement>("Edit comment").value).toBe("First reply");
    await redraw(thread(), { expanded: false, onToggle });
    await pick(user, "Edit");
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  test("MRG-113 while an edit saves no Edit shows anywhere, and the reply box stays usable", async () => {
    const user = userEvent.setup();
    await draw(thread(), { savingCommentEditId: root.id });
    expect(await edits(user)).toBe(0);
    const field = screen.getByLabelText("Reply");
    expect(field.hasAttribute("disabled")).toBe(false);
  });

  test("MRG-114 a save that fails brings the Edit controls back and keeps the edited text", async () => {
    const user = userEvent.setup();
    answerBlocks();
    await draw(thread(), {
      onEdit: async () => {
        throw new Error("the server is down");
      },
    });
    await pick(user, "Edit");
    await user.click(screen.getByLabelText("Edit comment"));
    await user.keyboard("{Control>}a{/Control}");
    await user.paste("My better words");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Couldn't send");
    expect(await edits(user)).toBe(1);
    expect(screen.getByLabelText<HTMLTextAreaElement>("Edit comment").value).toBe(
      "My better words"
    );
  });
});

describe("the thread's toolbar", () => {
  test("MRG-118 the toolbar resolves an open thread, and a resolved one reopens and says who resolved it", async () => {
    const user = userEvent.setup();
    const onAction = jest.fn();
    const { card, redraw } = await draw(thread(), { onAction });
    expect(screen.queryByRole("button", { name: "Reopen thread" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Resolve thread" }));
    const resolved = post(root.id, "Root comment", root.created_at, {
      resolved: true,
      resolved_at: "2026-09-10T00:30:00Z",
      resolved_by: { id: "bob", kind: "user" },
    });
    await redraw(thread({ resolved: true, root: { comment: resolved, kind: "comment" } }));
    expect(screen.queryByRole("button", { name: "Resolve thread" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Reopen thread" }));
    expect(onAction.mock.calls).toEqual([
      [root.id, "resolve"],
      [root.id, "reopen"],
    ]);
    expect(within(card()).getByText(/Resolved by/).textContent).toContain("bob");
  });

  test("an undecided suggestion keeps its toolbar after Reject, and offers no Resolve", async () => {
    const suggestion = post(root.id, "Suggested replacement.", root.created_at, {
      suggestion: { accepted: null, replace_with: "chosen text" },
    });
    await draw(thread({ root: { comment: suggestion, kind: "comment" } }));
    const toolbar = screen.getByRole("toolbar", { name: "Thread actions" });
    const reject = screen.getByRole("button", { name: "Reject suggestion" });
    expect(reject.compareDocumentPosition(toolbar) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(within(toolbar).queryByRole("button", { name: "Resolve thread" })).toBeNull();
    expect(within(toolbar).getByRole("button", { name: "More actions" })).toBeDefined();
  });
});

describe("an edit kept over a comment deleted since", () => {
  const KEPT =
    "This comment was deleted, and Dispatch saves no edit of a deleted comment. Your unsaved edit is kept in this browser.";

  /** The reader typed `edit` over the root, unsaved, and then its author deleted it. */
  async function keptOverDeleted(edit: string) {
    const user = userEvent.setup();
    answerBlocks();
    const drawn = await draw();
    await pick(user, "Edit");
    await user.click(screen.getByLabelText("Edit comment"));
    await user.keyboard("{Control>}a{/Control}");
    await user.paste(edit);
    const gone = post(root.id, "", root.created_at, {
      deleted_at: "2026-09-10T00:05:00Z",
      deleted_by: { id: "alice", kind: "user" },
    });
    await drawn.redraw(thread({ root: { comment: gone, kind: "comment" } }));
    await within(drawn.card()).findByRole("button", { name: "Copy my edit" });
    return { ...drawn, user };
  }

  const statuses = (card: HTMLElement) =>
    within(card)
      .queryAllByRole("status")
      .map((status) => status.textContent ?? "");

  test("MRG-115 the editor closes and the edit waits under the deleted line, its words not drawn", async () => {
    const { card } = await keptOverDeleted("My kept words");
    expect(screen.queryByLabelText("Edit comment")).toBeNull();
    expect(within(card()).queryByRole("button", { name: "Save" })).toBeNull();
    expect(statuses(card())).toEqual([KEPT]);
    expect(within(card()).getByText(/Deleted by/).textContent).toContain("alice");
    expect(card().textContent).not.toContain("My kept words");
  });

  test("MRG-116 Copy my edit puts the whole edit on the clipboard and draws none of it; Discard my edit drops it", async () => {
    const edit = "Said again.\n\nAnd a second paragraph of mine.";
    const { card, user } = await keptOverDeleted(edit);
    const written = clipboard();
    await user.click(within(card()).getByRole("button", { name: "Copy my edit" }));
    await waitFor(() => statuses(card()).join("") === `${KEPT}Your edit is copied.`);
    expect(written).toEqual([edit]);
    expect(card().textContent).not.toContain("second paragraph");
    await user.click(within(card()).getByRole("button", { name: "Discard my edit" }));
    expect(statuses(card())).toEqual([]);
  });

  test("MRG-117 a copy the browser refuses says so and keeps the edit", async () => {
    const { card, user } = await keptOverDeleted("Said again.");
    clipboard(async () => {
      throw new DOMException("Write permission denied.", "NotAllowedError");
    });
    await user.click(within(card()).getByRole("button", { name: "Copy my edit" }));
    await waitFor(
      () =>
        statuses(card()).join("") ===
        `${KEPT}Your edit was not copied: this browser refused the clipboard. It is still kept here.`
    );
    expect(within(card()).getByRole("button", { name: "Discard my edit" })).toBeDefined();
  });
});
