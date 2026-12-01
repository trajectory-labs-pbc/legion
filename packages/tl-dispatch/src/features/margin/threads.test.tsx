import { beforeAll, describe, expect, test } from "bun:test";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";

import type { Ask } from "@/upstream/contract";
import {
  answerDocument,
  type Comment,
  DOCUMENT,
  docComment,
  draw,
  openAsk,
  opener,
  shared,
} from "../../../tests/margin";
import { waitFor } from "../../../tests/network";
import { answerRequests, warmMarkdownRenderer } from "../../../tests/upstream";

beforeAll(async () => {
  await warmMarkdownRenderer();
});

/** The box a thread stands in: what the aligned stack places. */
const box = (id: string) => screen.getByTestId(`margin-comment-${id}`).parentElement;
const section = (name: string) => screen.queryByRole("region", { name });

/** The document reports where its marks stand, each at `top`. */
function placeMarks(tops: Record<string, number>) {
  act(() =>
    shared.margin?.setMarkPlacements(
      new Map(Object.entries(tops).map(([mark, top], pos) => [mark, { pos, top }]))
    )
  );
}

describe("the threads beside the document", () => {
  test("MRG-34 an anchored thread stands at the height of its words in the document", async () => {
    answerDocument([], () => [docComment("a", { mark: "m-a" })]);
    await draw();
    placeMarks({ "m-a": 140 });
    await waitFor(() => box("a")?.style.marginTop === "140px");
  });

  test("MRG-35 a thread that would overlap the one above stands 8 px below it", async () => {
    answerDocument([], () => [
      docComment("a", { created_at: "2026-09-09T00:00:00Z", mark: "m-a" }),
      docComment("b", { created_at: "2026-09-09T00:01:00Z", mark: "m-b" }),
    ]);
    await draw();
    placeMarks({ "m-a": 100, "m-b": 100 });
    // The test's layout gives each thread no height, so the next free place is 8 px under the top.
    await waitFor(() => box("a")?.style.marginTop === "100px");
    expect(box("b")?.style.marginTop).toBe("108px");
  });

  test("MRG-36 a thread whose words are not placed yet stacks under the one before it", async () => {
    answerDocument([], () => [
      docComment("a", { created_at: "2026-09-09T00:00:00Z", mark: "m-a" }),
      docComment("b", { created_at: "2026-09-09T00:01:00Z", mark: "m-b" }),
    ]);
    await draw();
    placeMarks({ "m-a": 60 });
    await waitFor(() => box("a")?.style.marginTop === "60px");
    expect(box("b")?.style.marginTop).toBe("68px");
  });

  test("MRG-39 a thread whose words are gone but whose block remains stands beside the block", async () => {
    const orphan = docComment("a");
    answerDocument([], () => [
      {
        ...orphan,
        anchor: {
          ...orphan.anchor,
          block_id: "block-7",
          mark_id: "m-a",
          orphaned: true,
          quote: "brown",
          artifact_id: "art-1",
          version: 1,
        },
      },
    ]);
    await draw();
    act(() => shared.margin?.setBlockPlacements(new Map([["block-7", { pos: 3, top: 320 }]])));
    await waitFor(() => box("a")?.style.marginTop === "320px");
    expect(
      within(section("Anchored comments") ?? document.body).getByTestId("margin-comment-a")
    ).toBeDefined();
  });

  test("MRG-40 a thread with its words gone and no block flows under Discussion", async () => {
    const legacy = docComment("a");
    answerDocument([], () => [
      {
        ...legacy,
        anchor: {
          artifact_id: "art-1",
          block_id: null,
          mark_id: "m-a",
          orphaned: true,
          quote: "brown",
          version: 1,
        },
      },
    ]);
    await draw();
    expect(section("Anchored comments")).toBeNull();
    expect(
      within(section("Discussion") ?? document.body).getByTestId("margin-comment-a")
    ).toBeDefined();
  });

  test("MRG-41 a thread stays the same thread, with its reply's text, when its words are placed later", async () => {
    const user = userEvent.setup();
    answerDocument([], () => [docComment("a", { mark: "m-a" })]);
    await draw();
    await user.click(opener("a"));
    const field = await screen.findByRole("textbox");
    await user.type(field, "my reply");
    const thread = screen.getByTestId("margin-comment-a");
    placeMarks({ "m-a": 200 });
    await waitFor(() => box("a")?.style.marginTop === "200px");
    expect(screen.getByTestId("margin-comment-a")).toBe(thread);
    expect(screen.getByRole<HTMLTextAreaElement>("textbox").value).toBe("my reply");
  });
});

describe("opening a thread", () => {
  test("MRG-95 opening one thread closes the one open before", async () => {
    const user = userEvent.setup();
    answerDocument([], () => [
      docComment("a", { created_at: "2026-09-09T00:00:00Z", mark: "m-a" }),
      docComment("b", { created_at: "2026-09-09T00:01:00Z", mark: "m-b" }),
    ]);
    await draw();
    const thread = (id: string) => screen.getByTestId(`margin-comment-${id}`);
    const open = (id: string) => user.click(opener(id));
    await open("a");
    expect(thread("a").getAttribute("aria-expanded")).toBe("true");
    await open("b");
    expect(thread("b").getAttribute("aria-expanded")).toBe("true");
    expect(thread("a").getAttribute("aria-expanded")).toBe("false");
  });
});

describe("the selected thread's key", () => {
  test("r resolves the selected thread, and reopens it once resolved", async () => {
    const user = userEvent.setup();
    const sent: string[] = [];
    let resolved = false;
    const answer = (action: string, now: boolean) =>
      http.post(`/api/v1/comments/:id/${action}`, ({ params }) => {
        sent.push(`${action} ${String(params.id)}`);
        resolved = now;
        return HttpResponse.json(docComment("b", { resolved }));
      });
    answerRequests(answer("resolve", true), answer("reopen", false));
    answerDocument([], () => [
      docComment("a", { created_at: "2026-09-09T00:00:00Z" }),
      docComment("b", { created_at: "2026-09-09T00:01:00Z", resolved }),
    ]);
    await draw();
    await user.click(opener("b"));
    // The reply box takes the focus; the key is the page's once it leaves.
    act(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    });
    await user.keyboard("r");
    await waitFor(() => sent.length === 1);
    await waitFor(() => screen.queryByRole("button", { name: /^Resolved 1/ }) !== null);
    await user.keyboard("r");
    await waitFor(() => sent.length === 2);
    expect(sent).toEqual(["resolve b", "reopen b"]);
  });
});

describe("the Comments tab's lists", () => {
  test("MRG-75 the tab lists Needs you and its open asks, a rule, the decided asks, the anchored threads, then Discussion", async () => {
    const open = openAsk("ask-o", "Ship it?", "m-o");
    const decided = { ...openAsk("ask-d", "Which day?", "m-d"), state: "answered" as const };
    answerDocument([open, decided], () => [
      docComment("a", { mark: "m-a" }),
      docComment("b", { anchor: null }),
    ]);
    await draw();
    const list = screen.getByRole("region", { name: "Margin review items" });
    const order = [
      within(list).getByRole("heading", { name: "Needs you" }),
      list.querySelector('[data-margin-item="ask-o"]'),
      within(list).getByRole("separator"),
      list.querySelector('[data-margin-item="ask-d"]'),
      section("Anchored comments"),
      section("Discussion"),
    ];
    for (const [index, element] of order.entries()) {
      const next = order.at(index + 1);
      if (element === null || element === undefined || next === null || next === undefined) {
        expect(element ?? null).not.toBeNull();
        continue;
      }
      expect(element.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  test("MRG-79 a project document lists its threads that have no words", async () => {
    answerDocument([], () => [docComment("a", { anchor: null, body: "On the whole page" })]);
    await draw();
    expect(
      within(section("Discussion") ?? document.body).getByText("On the whole page")
    ).toBeDefined();
  });

  test("MRG-85 Resolved in the head counts the resolved threads and the folded asks, and shows them while on", async () => {
    const user = userEvent.setup();
    const folded = {
      ...openAsk("ask-w", "Old question?", "m-w"),
      resolution: {
        actor: { id: "alice", kind: "user" },
        at: "2026-10-25T00:00:00Z",
        kind: "withdrawn",
        reason: "Withdrawn by the close of CORE-1.",
      },
      state: "resolved",
    } satisfies Ask;
    answerDocument([folded], () => [
      docComment("a", { mark: "m-a" }),
      docComment("r", { body: "Settled", mark: "m-r", resolved: true }),
    ]);
    await draw();
    const toggle = screen.getByRole("button", { name: "Resolved 2" });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    expect(section("Resolved")).toBeNull();
    await user.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(within(section("Resolved") ?? document.body).getByText("Settled")).toBeDefined();
  });

  test("MRG-87 landing on a resolved thread turns Resolved on", async () => {
    answerDocument([], () => [docComment("r", { body: "Settled", mark: "m-r", resolved: true })]);
    await draw(`${DOCUMENT}?comment=r`);
    await waitFor(
      () =>
        screen.queryByRole("button", { name: "Resolved 1" })?.getAttribute("aria-pressed") ===
        "true"
    );
    expect(within(section("Resolved") ?? document.body).getByText("Settled")).toBeDefined();
  });

  test("MRG-88 a thread whose reply is out stays where it was while someone resolves it", async () => {
    const user = userEvent.setup();
    let resolved = false;
    const replies: string[] = [];
    answerRequests(
      http.post("/api/v1/artifacts/art-1/comments", async ({ request }) => {
        replies.push(await request.text());
        return new Promise<never>(() => {});
      })
    );
    answerDocument([], () => [docComment("a", { mark: "m-a", resolved })]);
    const { client } = await draw();
    await user.click(opener("a"));
    await user.type(await screen.findByRole("textbox"), "On it{Control>}{Enter}{/Control}");
    await waitFor(() => replies.length === 1);
    resolved = true;
    await act(() => client.invalidateQueries());
    await waitFor(() => client.isFetching() === 0);
    expect(
      within(section("Anchored comments") ?? document.body).getByTestId("margin-comment-a")
    ).toBeDefined();
    expect(section("Resolved")).toBeNull();
  });

  test("MRG-89 with nothing to list and nothing loading the tab says so", async () => {
    answerDocument([], (): Comment[] => []);
    await draw();
    expect(screen.getByText("No comments, asks, or suggestions on this document.")).toBeDefined();
  });
});
