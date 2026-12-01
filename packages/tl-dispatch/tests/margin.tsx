// The margin as the shell holds it, for the margin's tests: the pane drawn under the keymap and the
// margin's provider at a document or an issue, the reads it makes answered, and what a test drives
// through the margin's shared state.
import { afterEach } from "bun:test";
import { screen, within } from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { useCommand } from "@/commands/use-command";
import { MarginPane } from "@/features/margin";
import type { Ask } from "@/upstream/contract";
import { KeymapProvider, MarginProvider, useMargin } from "@/upstream/shell";
import { renderApp } from "./app";
import type { Move } from "./navigation";
import { answerReads, json, waitFor } from "./network";
import { issueAsk, marginComment, marginIssue } from "./upstream";
import { setWidth } from "./viewport";
import { signedInClient } from "./writes";

/** A comment as the comments read gives it. */
export type Comment = typeof marginComment;

export const DOCUMENT = "/projects/CORE/documents/handbook-md";

/** An open ask on the handbook, its mark `mark`, as the document's asks read gives it. */
export function openAsk(id: string, question: string, mark: string): Ask {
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

export const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  window.localStorage.clear();
});

/** What the test does through the margin's shared state: the document's report of where each
 *  mark stands. And the jump's command, as the palette and the shortcuts sheet read it. */
export const shared: {
  margin?: ReturnType<typeof useMargin>;
  nextAsk?: ReturnType<typeof useCommand>;
} = {};
function Probe(): ReactNode {
  shared.margin = useMargin();
  shared.nextAsk = useCommand("margin.next-ask");
  return null;
}

/** The pane as the shell holds it: the reader's width and whether they hid it, each kept. */
export function Held({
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

/** Answers the handbook's reads: the document, its asks, its comments as `comments` gives them
 *  at each read, and its subscribers. */
export function answerDocument(
  asks: readonly Ask[] = [],
  comments: () => readonly Comment[] = () => []
) {
  answerReads(["/api/v1/projects/CORE/artifacts/handbook-md"], () =>
    json({ id: "art-1", name: "Release handbook", project: "CORE", slug: "handbook-md" })
  );
  answerReads(["/api/v1/artifacts/art-1/asks"], () => json(asks));
  answerReads(["/api/v1/artifacts/art-1/comments"], () => json(comments()));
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
export async function draw(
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

/** The button that opens thread `id`: the closed card's, not one of its toolbar's. */
export const opener = (id: string) =>
  within(screen.getByTestId(`margin-comment-${id}`)).getByRole("button", {
    expanded: false,
    name: (_name, element) => element.closest('[role="toolbar"]') === null,
  });

export const column = () =>
  document.querySelector<HTMLElement>('[data-testid="desktop-margin-shell"]');
export const handle = () => screen.getByRole("separator", { name: "Resize margin" });

/** Answers the reads of issue `key`: the issue, with its spec, and its asks and comments. */
export function answerIssue(key = "CORE-1") {
  answerReads([`/api/v1/issues/${key}`], () => json({ ...marginIssue, key }));
  answerReads([`/api/v1/issues/${key}/asks`, `/api/v1/issues/${key}/comments`], () => json([]));
  answerReads(["/api/v1/me/state"], () => json({}));
  answerReads(
    ["/api/v1/artifacts/artifact-1/asks", "/api/v1/artifacts/artifact-1/subscribers"],
    () => json([])
  );
}

/** A comment on the handbook: on the words `quote`, marked `mark`, by `alice`, open; `fields`
 *  change any of it. */
export function docComment(
  id: string,
  fields: Partial<Comment> & { quote?: string; mark?: string } = {}
): Comment {
  const { quote = "brown", mark = `m-${id}`, ...rest } = fields;
  return {
    ...marginComment,
    anchor: {
      artifact_id: "art-1",
      block_id: null,
      mark_id: mark,
      orphaned: false,
      quote,
      version: 1,
    },
    artifact_id: "art-1",
    body: `Comment ${id}`,
    id,
    issue_key: null,
    ...rest,
  };
}
