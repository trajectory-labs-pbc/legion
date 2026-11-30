import { afterEach, beforeAll, describe, expect, test } from "bun:test";
import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { useCommand } from "@/commands/use-command";
import type { Ask } from "@/upstream/contract";
import { KeymapProvider, MarginProvider, useMargin } from "@/upstream/shell";
import { renderApp } from "../../../tests/app";
import type { Move } from "../../../tests/navigation";
import { answerReads, holdReads, json, readFailed, waitFor } from "../../../tests/network";
import { issueAsk, marginIssue, warmMarkdownRenderer } from "../../../tests/upstream";
import { setWidth } from "../../../tests/viewport";
import { signedInClient } from "../../../tests/writes";
import { MarginPane } from "./pane";

beforeAll(async () => {
  await warmMarkdownRenderer();
});

const DOCUMENT = "/projects/CORE/documents/handbook-md";

/** An open ask on the handbook, its mark `mark`, as the document's asks read gives it. */
function openAsk(id: string, question: string, mark: string): Ask {
  const {
    thread: _thread,
    issue: _issue,
    ...ask
  } = issueAsk({
    anchor: {
      artifact_id: "art-1",
      block_id: null,
      mark_id: mark,
      orphaned: false,
      quote: question,
      version: 1,
    },
    artifact_id: "art-1",
    id,
    issue_key: null,
    question,
  });
  return ask;
}

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  window.localStorage.clear();
});

/** What the test does through the margin's shared state: the document's report of where each
 *  mark stands. And the jump's command, as the palette and the shortcuts sheet read it. */
const shared: {
  margin?: ReturnType<typeof useMargin>;
  nextAsk?: ReturnType<typeof useCommand>;
} = {};
function Probe(): ReactNode {
  shared.margin = useMargin();
  shared.nextAsk = useCommand("margin.next-ask");
  return null;
}

/** The pane as the shell holds it: the reader's width and whether they hid it, each kept. */
function Held({
  hasMargin,
  widths,
  stored = 384,
}: {
  hasMargin: boolean;
  widths: number[];
  stored?: number;
}): ReactNode {
  const [collapsed, setCollapsed] = useState(false);
  const [width, setWidthTo] = useState(stored);
  return (
    <MarginPane
      collapsed={collapsed}
      hasMargin={hasMargin}
      onCollapsedChange={setCollapsed}
      onWidthChange={(next) => {
        widths.push(next);
        setWidthTo(next);
      }}
      width={width}
    />
  );
}

/** Answers the handbook's reads: the document, its asks and comments, and the reader's Inbox. */
function answerDocument(asks: readonly Ask[] = []) {
  answerReads(["/api/v1/projects/CORE/artifacts/handbook-md"], () =>
    json({ id: "art-1", name: "Release handbook", project: "CORE", slug: "handbook-md" })
  );
  answerReads(["/api/v1/artifacts/art-1/asks"], () => json(asks));
  answerReads(["/api/v1/artifacts/art-1/comments"], () => json([]));
  answerReads(["/api/v1/artifacts/art-1/subscribers"], () => json([]));
  for (const ask of asks) {
    answerReads([`/api/v1/asks/${ask.id}`], () =>
      json({
        ask,
        answers: [],
        claimant: null,
        edits: [],
        followers: [],
        replies: [],
        route: null,
        route_holder: null,
        route_status: null,
        route_status_reason: null,
      })
    );
  }
}

/**
 * Draws the margin at `path`, 1440 px wide unless a width is named, with `inbox` as the reader's
 * inbox and `stored` as the width the shell kept.
 */
async function draw(
  path = DOCUMENT,
  {
    hasMargin = true,
    width = 1440,
    move,
    inbox = [],
    stored,
  }: { hasMargin?: boolean; width?: number; move?: Move; inbox?: Ask[]; stored?: number } = {}
) {
  setWidth(width);
  answerReads(["/api/v1/inbox"], () => json(inbox));
  const client = signedInClient();
  const widths: number[] = [];
  mounted.push(
    renderApp(
      <KeymapProvider>
        <MarginProvider>
          <Probe />
          <Held hasMargin={hasMargin} stored={stored} widths={widths} />
        </MarginProvider>
      </KeymapProvider>,
      { path, client, move }
    )
  );
  await waitFor(() => client.isFetching() === 0);
  return { client, widths };
}

const column = () => document.querySelector<HTMLElement>('[data-testid="desktop-margin-shell"]');
const handle = () => screen.getByRole("separator", { name: "Resize margin" });

describe("the margin's column", () => {
  test("MRG-1 beside a document from 1280 px it is a column 384 px wide, named Review margin", async () => {
    answerDocument();
    await draw();
    expect(column()?.style.width).toBe("384px");
    expect(column()?.hidden).toBe(false);
    const sheet = screen.getByRole("complementary", { name: "Review margin" });
    expect(column()?.contains(sheet)).toBe(true);
  });

  test("MRG-2 a page with no document draws no margin and takes no width", async () => {
    await draw("/settings", { hasMargin: false });
    expect(column()).toBeNull();
    expect(screen.queryByRole("complementary")).toBeNull();
  });

  test("MRG-3 dragging the handle left widens the margin, and right narrows it", async () => {
    answerDocument();
    const { widths } = await draw();
    const bar = handle();
    bar.setPointerCapture = () => {};
    bar.releasePointerCapture = () => {};
    fireEvent.pointerDown(bar, { button: 0, clientX: 1000, pointerId: 1 });
    fireEvent.pointerMove(bar, { clientX: 960, pointerId: 1 });
    expect(column()?.style.width).toBe("424px");
    fireEvent.pointerMove(bar, { clientX: 1050, pointerId: 1 });
    expect(column()?.style.width).toBe("334px");
    fireEvent.pointerUp(bar, { clientX: 1050, pointerId: 1 });
    fireEvent.pointerMove(bar, { clientX: 900, pointerId: 1 });
    expect(column()?.style.width).toBe("334px");
    expect(widths).toEqual([424, 334]);
  });

  test("MRG-4 with the handle focused, the left arrow widens by 24 px and the right narrows", async () => {
    answerDocument();
    await draw();
    handle().focus();
    fireEvent.keyDown(handle(), { key: "ArrowLeft" });
    expect(column()?.style.width).toBe("408px");
    fireEvent.keyDown(handle(), { key: "ArrowRight" });
    fireEvent.keyDown(handle(), { key: "ArrowRight" });
    expect(column()?.style.width).toBe("360px");
  });

  test("MRG-5 a double press on the handle puts the width back to 384 px", async () => {
    answerDocument();
    await draw();
    fireEvent.keyDown(handle(), { key: "ArrowLeft" });
    fireEvent.doubleClick(handle());
    expect(column()?.style.width).toBe("384px");
  });

  test("MRG-6 the width stays between 280 px and 60 % of the window", async () => {
    answerDocument();
    const { widths } = await draw();
    const widest = Math.floor(1440 * 0.6);
    for (let press = 0; press < 10; press += 1) fireEvent.keyDown(handle(), { key: "ArrowRight" });
    expect(column()?.style.width).toBe("280px");
    expect(widths.at(-1)).toBe(280);
    for (let press = 0; press < 40; press += 1) fireEvent.keyDown(handle(), { key: "ArrowLeft" });
    expect(column()?.style.width).toBe(`${widest}px`);
    expect(widths.at(-1)).toBe(widest);
  });

  test("MRG-6 a width the shell kept from a wider window is drawn at 60 % of this one", async () => {
    answerDocument();
    await draw(DOCUMENT, { stored: 2000 });
    expect(column()?.style.width).toBe(`${Math.floor(1440 * 0.6)}px`);
  });

  test("MRG-7 the handle is a vertical separator that says its width, its bounds and what it sizes", async () => {
    answerDocument();
    await draw();
    const bar = handle();
    expect(bar.getAttribute("aria-orientation")).toBe("vertical");
    expect(bar.getAttribute("aria-valuenow")).toBe("384");
    expect(bar.getAttribute("aria-valuemin")).toBe("280");
    expect(bar.getAttribute("aria-valuemax")).toBe("864");
    expect(bar.getAttribute("aria-controls")).toBe("review-margin");
    expect(document.getElementById("review-margin")?.getAttribute("aria-label")).toBe(
      "Review margin"
    );
  });

  test("MRG-8 the width the reader sets is handed to the shell, which keeps it", async () => {
    answerDocument();
    const { widths } = await draw();
    fireEvent.keyDown(handle(), { key: "ArrowLeft" });
    fireEvent.doubleClick(handle());
    expect(widths).toEqual([408, 384]);
  });

  test("MRG-9 Hide margin folds the column to a rail, Collapsed margin, whose Show margin brings it back", async () => {
    const user = userEvent.setup();
    answerDocument();
    await draw();
    await user.click(screen.getByRole("button", { name: "Hide margin" }));
    expect(column()?.hidden).toBe(true);
    const rail = screen.getByRole("complementary", { name: "Collapsed margin" });
    await user.click(within(rail).getByRole("button", { name: "Show margin" }));
    expect(column()?.hidden).toBe(false);
    expect(screen.queryByRole("complementary", { name: "Collapsed margin" })).toBeNull();
  });

  test("MRG-10 under the rail the column stays drawn, hidden", async () => {
    const user = userEvent.setup();
    answerDocument();
    await draw();
    const sheet = document.getElementById("review-margin");
    await user.click(screen.getByRole("button", { name: "Hide margin" }));
    expect(document.getElementById("review-margin")).toBe(sheet);
    expect(sheet?.closest("[hidden]")).toBe(column());
  });

  test("MRG-11 a compose the margin shows brings a hidden column back", async () => {
    const user = userEvent.setup();
    answerDocument();
    await draw();
    await user.click(screen.getByRole("button", { name: "Hide margin" }));
    expect(column()?.hidden).toBe(true);
    await act(async () => {
      void shared.margin
        ?.composeForMark({
          anchor: { artifact: "art-1", mark_id: "m-1", quote: "selected" },
          kind: "comment",
        })
        .catch(() => undefined);
    });
    await waitFor(() => column()?.hidden === false);
  });
});

describe("the margin's head", () => {
  test("MRG-73 a document's margin has the one tab, Comments", async () => {
    answerDocument();
    await draw();
    const tabs = within(screen.getByRole("tablist", { name: "Margin" })).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Comments"]);
    expect(tabs[0]?.getAttribute("aria-selected")).toBe("true");
  });

  test("MRG-90 a margin with no issue or document open says to open one", async () => {
    await draw("/settings");
    expect(screen.getByText("Open an issue or document to review its margin.")).toBeDefined();
    expect(screen.queryByRole("tablist")).toBeNull();
  });

  test("MRG-222 Needs you says the open asks' count and selects the next in the document's order, going round", async () => {
    const user = userEvent.setup();
    const first = openAsk("ask-a", "Is the guide right?", "mark-a");
    const second = openAsk("ask-b", "Ship on Friday?", "mark-b");
    // The server lists the later one first; the document places it lower.
    answerDocument([second, first]);
    await draw();
    act(() =>
      shared.margin?.setMarkPlacements(
        new Map([
          ["mark-a", { pos: 10, top: 100 }],
          ["mark-b", { pos: 90, top: 600 }],
        ])
      )
    );
    const jump = await screen.findByRole("button", { name: "Next ask that needs you, 2 open" });
    expect(jump.textContent).toBe("2Needs you");
    await user.click(jump);
    expect(shared.margin?.selectedItemId).toBe("ask-a");
    await user.click(jump);
    expect(shared.margin?.selectedItemId).toBe("ask-b");
    await user.click(jump);
    expect(shared.margin?.selectedItemId).toBe("ask-a");
  });

  test("MRG-223 on a document j and k walk the open asks, and the button's tooltip names the key", async () => {
    const user = userEvent.setup();
    answerDocument([
      openAsk("ask-a", "Is the guide right?", "mark-a"),
      openAsk("ask-b", "Ship on Friday?", "mark-b"),
    ]);
    await draw();
    await screen.findByRole("button", { name: /^Next ask that needs you/ });
    expect(shared.nextAsk?.enabled).toBe(true);
    // With none selected, k starts from the last.
    await user.keyboard("k");
    expect(shared.margin?.selectedItemId).toBe("ask-b");
    await user.keyboard("j");
    expect(shared.margin?.selectedItemId).toBe("ask-a");
    await user.keyboard("j");
    expect(shared.margin?.selectedItemId).toBe("ask-b");
    await user.keyboard("k");
    expect(shared.margin?.selectedItemId).toBe("ask-a");
    expect(
      screen
        .getByRole("button", { name: /^Next ask that needs you/ })
        .getAttribute("aria-keyshortcuts")
    ).toBe("J");
  });

  test("MRG-224 with no open ask the head has no Needs you, and j selects nothing", async () => {
    const user = userEvent.setup();
    answerDocument();
    await draw();
    expect(screen.queryByRole("button", { name: /needs you/i })).toBeNull();
    // Off, so the palette and the shortcuts sheet do not offer it.
    expect(shared.nextAsk?.enabled).toBe(false);
    await user.keyboard("j");
    expect(shared.margin?.selectedItemId).toBeUndefined();
  });
});

/** Answers the reads of issue `key`: the issue, with its spec, and its asks and comments. */
function answerIssue(key = "CORE-1") {
  answerReads([`/api/v1/issues/${key}`], () => json({ ...marginIssue, key }));
  answerReads([`/api/v1/issues/${key}/asks`, `/api/v1/issues/${key}/comments`], () => json([]));
  answerReads(["/api/v1/me/state"], () => json({}));
  answerReads(
    ["/api/v1/artifacts/artifact-1/asks", "/api/v1/artifacts/artifact-1/subscribers"],
    () => json([])
  );
}

describe("an issue's margin", () => {
  test("MRG-72 an issue's margin has the tabs Comments and Pinned, Comments first and chosen", async () => {
    answerIssue();
    await draw("/issues/CORE-1");
    const tabs = within(screen.getByRole("tablist", { name: "Margin" })).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Comments", "Pinned"]);
    expect(tabs.map((tab) => tab.getAttribute("aria-selected"))).toEqual(["true", "false"]);
  });

  test("MRG-74 each issue the reader opens starts on Comments", async () => {
    const user = userEvent.setup();
    answerIssue("CORE-1");
    answerIssue("CORE-2");
    const move: Move = {};
    await draw("/issues/CORE-1", { move });
    await user.click(screen.getByRole("tab", { name: "Pinned" }));
    expect(screen.getByRole("tab", { name: "Pinned" }).getAttribute("aria-selected")).toBe("true");
    await act(async () => move.to?.("/issues/CORE-2"));
    await waitFor(
      () =>
        screen.queryByRole("tab", { name: "Comments" })?.getAttribute("aria-selected") === "true"
    );
  });

  test("MRG-222 on an issue's Pinned tab, Needs you goes back to Comments with the ask selected", async () => {
    const user = userEvent.setup();
    answerIssue();
    const ask = { ...openAsk("ask-i", "Which region?", "mark-i"), issue_key: "CORE-1" };
    answerReads(["/api/v1/asks/ask-i"], () => json(ask));
    answerReads(["/api/v1/issues/CORE-1/subscribers"], () => json([]));
    await draw("/issues/CORE-1", { inbox: [ask] });
    await user.click(screen.getByRole("tab", { name: "Pinned" }));
    await user.click(screen.getByRole("button", { name: "Next ask that needs you, 1 open" }));
    expect(screen.getByRole("tab", { name: "Comments" }).getAttribute("aria-selected")).toBe(
      "true"
    );
    expect(shared.margin?.selectedItemId).toBe("ask-i");
  });

  test("MRG-209 an issue still loading says Loading margin, and one that failed says so with Retry", async () => {
    const user = userEvent.setup();
    holdReads("/api/v1/issues/CORE-1");
    answerReads(["/api/v1/issues/CORE-1/asks", "/api/v1/issues/CORE-1/comments"], () => json([]));
    answerReads(["/api/v1/me/state"], () => json({}));
    setWidth(1440);
    answerReads(["/api/v1/inbox"], () => json([]));
    const client = signedInClient();
    mounted.push(
      renderApp(
        <KeymapProvider>
          <MarginProvider>
            <Held hasMargin widths={[]} />
          </MarginProvider>
        </KeymapProvider>,
        { path: "/issues/CORE-1", client }
      )
    );
    expect(await screen.findByText("Loading margin…")).toBeDefined();
    for (const view of mounted.splice(0)) view.unmount();
    let failing = true;
    answerReads(["/api/v1/issues/CORE-2"], () =>
      failing ? readFailed() : json({ ...marginIssue, key: "CORE-2" })
    );
    answerReads(["/api/v1/issues/CORE-2/asks", "/api/v1/issues/CORE-2/comments"], () => json([]));
    await draw("/issues/CORE-2");
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Could not load this issue's margin.");
    failing = false;
    await user.click(within(alert).getByRole("button", { name: "Retry" }));
    await waitFor(() => screen.queryByText("Could not load this issue's margin.") === null);
  });
});
