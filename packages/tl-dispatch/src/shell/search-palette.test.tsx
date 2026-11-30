import { afterEach, beforeEach, describe, expect, jest, spyOn, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { Link, MemoryRouter, useLocation, useNavigate } from "react-router-dom";

import { api } from "@/upstream/api";
import type { Project, SearchResponse, SearchResult } from "@/upstream/contract";
import { appKeymap } from "@/upstream/keys";
import {
  KEYSTROKE_DEBOUNCE_MS,
  MEANING_PAUSE_MS,
  SEARCH_OPERATOR_EXCLUDE,
  SEARCH_OPERATOR_PHRASE,
  SEARCH_QUERY_MAX,
} from "@/upstream/logic/search";
import { whoAmIQuery } from "@/upstream/queries";
import { KeymapProvider } from "@/upstream/shell";
import { answerReads, holdReads, json } from "../../tests/network";
import {
  BLOCK_ID_ATTRIBUTE,
  realClock,
  searchAnswer,
  tick,
  userOnFakeClock,
  warmMarkdownRenderer,
} from "../../tests/upstream";
import type * as PaletteModule from "./search-palette";
import { SearchPalette } from "./search-palette";

/** A search the palette makes ends with React Query's abort signal. */
const aborts = { signal: expect.anything() };

const results: SearchResult[] = [
  {
    artifact: { name: "spec.md", slug: "spec" },
    href: "/issues/LEGION-2/spec?q=sextant",
    id: "document-2",
    owner: { key: "LEGION-2", kind: "issue", status: "done", title: "Navigation instruments" },
    kind: "document",
    rank: 3,
    snippet: "The <mark>sextant</mark> measures altitude.",
  },
  {
    href: "/issues/LEGION-3",
    id: "LEGION-3",
    owner: { key: "LEGION-3", kind: "issue", status: "todo", title: "Instrument research" },
    kind: "issue",
    rank: 2,
    snippet: "Research <mark>sextant</mark> history.",
  },
  {
    href: "/issues/LEGION-2/comments/comment-2",
    id: "comment-2",
    owner: { key: "LEGION-2", kind: "issue", status: "done", title: "Navigation instruments" },
    kind: "comment",
    rank: 1,
    snippet: "Discuss the <mark>sextant</mark> diagram.",
  },
];

function issueHit(key: string): SearchResult {
  return {
    href: `/issues/${key}`,
    id: key,
    kind: "issue",
    owner: { key, kind: "issue", status: "todo", title: `Instrument ${key}` },
    rank: 1,
    snippet: `The <mark>sextant</mark> of ${key}.`,
  };
}

const optionIdOf = (result: SearchResult) => `search-option-${result.kind}-${result.id}`;

// Every test runs on a held clock: the palette's two search timers fire when a test moves it.
let issueSummary: ReturnType<typeof spyOn<typeof api, "getIssueSummary">>;
beforeEach(() => {
  jest.useFakeTimers();
  issueSummary = spyOn(api, "getIssueSummary").mockImplementation((key) =>
    Promise.resolve({
      documents: [],
      key,
      project: key.split("-")[0] ?? "",
      status: "todo",
      title: `Instrument ${key}`,
    })
  );
});
const cleanups: (() => void)[] = [];
/** Takes down what the test drew and registered, newest first. */
function unmountAll(): void {
  for (const cleanup of cleanups.splice(0).reverse()) cleanup();
}
afterEach(() => {
  unmountAll();
  issueSummary.mockRestore();
  realClock();
});

function CurrentRoute(): ReactNode {
  const location = useLocation();
  return <output data-testid="current-route">{`${location.pathname}${location.search}`}</output>;
}

function Navigator({ to, replace = false }: { to: string | number; replace?: boolean }) {
  const navigate = useNavigate();
  return (
    <button
      onClick={() => (typeof to === "number" ? navigate(to) : navigate(to, { replace }))}
      type="button"
    >
      Move
    </button>
  );
}

/**
 * The palette as the shell holds it: open unless `closed`, closing itself when it asks, and
 * opened again by its opener, beside the address it is on.
 */
function Host({
  closed = false,
  onClose,
  Palette,
}: {
  closed?: boolean;
  onClose: () => void;
  Palette: typeof SearchPalette;
}) {
  const [open, setOpen] = useState(!closed);
  return (
    <>
      <button onClick={() => setOpen(true)} type="button">
        Open search
      </button>
      <Palette
        onClose={() => {
          onClose();
          setOpen(false);
        }}
        open={open}
      />
    </>
  );
}

async function renderPalette({
  closed,
  control,
  entries = ["/"],
  index,
  onClose = () => {},
  Palette = SearchPalette,
  seed,
}: {
  closed?: boolean;
  control?: ReactNode;
  entries?: string[];
  index?: number;
  onClose?: () => void;
  Palette?: typeof SearchPalette;
  /** Reads in the cache before the palette opens, as the shell has made them. */
  seed?: (client: QueryClient) => Promise<void>;
} = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await seed?.(client);
  const view = render(
    <MemoryRouter initialEntries={entries} initialIndex={index}>
      <QueryClientProvider client={client}>
        <KeymapProvider>
          <CurrentRoute />
          {control}
          <Host closed={closed} onClose={onClose} Palette={Palette} />
        </KeymapProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
  cleanups.push(() => {
    view.unmount();
    client.clear();
  });
  // The palette's first reads, the viewer and the projects, land before the test goes on.
  await tick(0);
  return client;
}

const box = () => screen.getByRole<HTMLInputElement>("combobox", { name: "Search" });
const optionIds = () => screen.queryAllByRole("option").map((option) => option.id);
const route = () => screen.getByTestId("current-route").textContent;

/** Types `query` and moves past the keystroke's debounce: the keyword search goes out. */
async function type(user: UserEvent, query: string): Promise<HTMLInputElement> {
  const input = box();
  await user.clear(input);
  await user.click(input);
  await user.paste(query);
  await tick(KEYSTROKE_DEBOUNCE_MS);
  return input;
}

/** `type`, then waits for the hits it brings. */
async function searchFor(user: UserEvent, query: string): Promise<HTMLInputElement> {
  const input = await type(user, query);
  await waitFor(() => expect(screen.getAllByRole("option").length).toBeGreaterThan(0));
  return input;
}

function answerSearch(hits: SearchResult[]) {
  const search = spyOn(api, "search").mockResolvedValue(searchAnswer(hits));
  cleanups.push(() => search.mockRestore());
  return search;
}

/** A page's command whose label holds `issue` past its start, as `Close issue` does. */
function registerClose(ran: string[]): void {
  cleanups.push(
    appKeymap.register("global", [
      { id: "close", keys: [], label: "Close issue", run: () => ran.push("close") },
    ])
  );
}
const CLOSE_ROW = "search-option-action-global-close";

describe("results", () => {
  test("SRC-1 hits are grouped under their issue, with the matched words marked, and a done issue's dimmed", async () => {
    await warmMarkdownRenderer();
    const user = userOnFakeClock();
    answerSearch(results);
    await renderPalette();
    await searchFor(user, "sextant");
    await waitFor(() =>
      expect(screen.getAllByText("sextant", { selector: "mark" }).length).toBeGreaterThan(0)
    );
    expect(screen.getAllByRole("group").map((group) => group.getAttribute("aria-label"))).toEqual([
      "LEGION-2: Navigation instruments",
      "LEGION-3: Instrument research",
    ]);
    expect(optionIds()).toEqual([
      optionIdOf(results[0] as SearchResult),
      optionIdOf(results[2] as SearchResult),
      optionIdOf(results[1] as SearchResult),
    ]);
    const done = screen.getByRole("group", { name: "LEGION-2: Navigation instruments" });
    expect(done.getAttribute("data-status")).toBe("done");
    expect(done.querySelectorAll("[data-muted]")).toHaveLength(2);
    expect(
      document.getElementById(optionIdOf(results[1] as SearchResult))?.hasAttribute("data-muted")
    ).toBe(false);
    // A hit is one 36 px row, its glyph in the 16 px slot, its kind said by the glyph, not a chip.
    for (const option of screen.getAllByRole("option")) {
      expect(option.className).toContain("h-list-row-1");
      expect(option.querySelector("[data-slot=list-row-disc]")).toBeNull();
      expect(option.querySelector("[data-slot=badge]")).toBeNull();
    }
    const kinds = screen
      .getAllByRole("option")
      .map((option) => option.querySelector("[role=img]")?.getAttribute("aria-label"));
    expect(kinds.slice(0, 2)).toEqual(["doc", "comment"]);
    // The issue whose own text matched is that hit's row: its status, key and text, no heading.
    const headings = [...document.querySelectorAll("#search-results > [role=presentation]")];
    expect(headings.map((heading) => heading.textContent?.startsWith("LEGION-2"))).toEqual([true]);
    const own = document.getElementById(optionIdOf(results[1] as SearchResult));
    expect(own?.querySelector("[role=img]")?.getAttribute("aria-label")).toBe("Status: Todo");
    expect(own?.querySelector("[data-slot=list-row-content]")?.textContent).toStartWith(
      "LEGION-3Research sextant history."
    );
    // A document hit under an issue names the document before its text.
    expect(document.getElementById(optionIdOf(results[0] as SearchResult))?.textContent).toContain(
      "spec.mdThe sextant measures altitude."
    );
    // A match is the full ink on the selected row's fill, never the browser's yellow.
    for (const mark of screen.getAllByText("sextant", { selector: "mark" })) {
      expect(mark.className).toContain("bg-row-selected");
      expect(mark.className).toContain("text-foreground");
    }
    expect(screen.queryByText(/^Showing the best/)).toBeNull();
  });

  test("SRC-2 says how many matches a query has when the list holds fewer", async () => {
    const user = userOnFakeClock();
    const search = spyOn(api, "search").mockResolvedValue({
      ...searchAnswer(results),
      reachable: 300,
      total: 1328,
    });
    cleanups.push(() => search.mockRestore());
    await renderPalette();
    await searchFor(user, "sextant");
    expect(screen.getByText("Showing the best 3 of 1328 matches")).toBeDefined();
  });

  test("SRC-3 an edited post's hit carries the edited mark, and a post nobody edited does not", async () => {
    const user = userOnFakeClock();
    const edited: SearchResult = {
      ...(results[2] as SearchResult),
      edited_at: "2026-10-01T00:00:00Z",
      id: "comment-3",
    };
    const standing = results[2] as SearchResult;
    answerSearch([edited, standing]);
    await renderPalette();
    await searchFor(user, "sextant");
    const option = (result: SearchResult) => document.getElementById(optionIdOf(result));
    await waitFor(() => expect(option(edited)?.textContent).toContain("edited"));
    await waitFor(() => expect(option(standing)?.textContent).toContain("diagram"));
    expect(option(standing)?.textContent).not.toContain("edited");
  });

  test("SRC-4 a deleted post's hit draws the deleted line where its snippet would be", async () => {
    await warmMarkdownRenderer();
    const user = userOnFakeClock();
    const deleted: SearchResult = {
      ...(results[2] as SearchResult),
      deleted_at: "2026-10-02T00:00:00Z",
      deleted_by: { id: "alice", kind: "user" },
      edited_at: "2026-10-01T00:00:00Z",
      id: "comment-4",
      snippet: "",
    };
    const standing = results[2] as SearchResult;
    answerSearch([deleted, standing]);
    await renderPalette();
    await searchFor(user, "sextant");
    const option = (result: SearchResult) => document.getElementById(optionIdOf(result));
    const line = () => option(deleted)?.querySelector("[data-post-deleted]");
    await waitFor(() => expect(line()?.textContent).toContain("Deleted by alice"));
    expect(option(deleted)?.textContent).not.toContain("edited");
    expect(option(standing)?.querySelector("[data-post-deleted]")).toBeNull();
    await waitFor(() =>
      expect(option(standing)?.textContent).toContain("Discuss the sextant diagram.")
    );
  });

  test("SRC-5 a document's hits are listed under the document, and a click opens their discussion", async () => {
    const user = userOnFakeClock();
    answerSearch([
      {
        artifact: { name: "Navigation design", slug: "navigation-design" },
        href: "/projects/CORE/documents/navigation-design?comment=comment-2",
        id: "comment-2",
        kind: "comment",
        owner: {
          artifact_id: "document-2",
          kind: "document",
          name: "Navigation design",
          project: "CORE",
          slug: "navigation-design",
        },
        rank: 1,
        snippet: "Discuss the <mark>sextant</mark> diagram.",
      },
    ]);
    await renderPalette();
    await searchFor(user, "sextant");
    expect(screen.getByRole("group", { name: "CORE: Navigation design" })).toBeTruthy();
    await user.click(screen.getByRole("option"));
    expect(route()).toBe("/projects/CORE/documents/navigation-design?comment=comment-2");
  });

  test("SRC-6 an ask hit says where it stands, who closed it, and its latest answer", async () => {
    await warmMarkdownRenderer();
    const user = userOnFakeClock();
    const answer = {
      at: "2026-10-01T00:00:00Z",
      selected: ["Brass", "Steel"],
      text: "Keep **both** frames.",
      user: "alice",
    };
    const resolution = {
      actor: { id: "bob", kind: "user" as const },
      at: "2026-10-02T00:00:00Z",
      kind: "resolved" as const,
      reason: "Settled in the spec.",
    };
    const askHit = (id: string, ask: SearchResult["ask"]): SearchResult => ({
      ask,
      href: `/issues/LEGION-5/asks/${id}`,
      id,
      kind: "ask",
      owner: { key: "LEGION-5", kind: "issue", status: "todo", title: "Orrery" },
      rank: 1,
      snippet: `Which <mark>orrery</mark> frame, ${id}?`,
    });
    answerSearch([
      askHit("open", { state: "open" }),
      askHit("answered", { answer: { ...answer, selected: [], text: null }, state: "answered" }),
      askHit("closed", { resolution, state: "resolved" }),
      askHit("closed-answered", { answer, resolution, state: "resolved" }),
    ]);
    await renderPalette();
    await searchFor(user, "orrery");
    const option = (id: string) => document.getElementById(`search-option-ask-${id}`);
    await waitFor(() => expect(option("closed-answered")?.textContent).toContain("both"));
    expect(option("open")?.textContent).toContain("Open");
    expect(option("answered")?.textContent).toContain("Answered");
    expect(option("answered")?.textContent).toContain("alice · ");
    expect(option("answered")?.textContent).toContain("No option chosen");
    expect(option("closed")?.textContent).toContain("Closed, no answer");
    expect(option("closed")?.textContent).toContain("Resolved by bob · ");
    expect(option("closed")?.textContent).not.toContain("alice");
    expect(option("closed-answered")?.textContent).toContain("Closed after an answer");
    expect(option("closed-answered")?.textContent).toContain("Chose Brass, Steel");
  });

  test("SRC-7 an ask hit shows only the start of a long answer, cut at a word, on its second line", async () => {
    await warmMarkdownRenderer();
    const user = userOnFakeClock();
    const text = `Keep **both** frames. ${"The meridian ring stays level. ".repeat(80)}zenithward`;
    answerSearch([
      {
        ask: {
          answer: { at: "2026-10-01T00:00:00Z", selected: [], text, user: "alice" },
          state: "answered",
        },
        href: "/issues/LEGION-5/asks/long",
        id: "long",
        kind: "ask",
        owner: { key: "LEGION-5", kind: "issue", status: "todo", title: "Orrery" },
        rank: 1,
        snippet: "Which <mark>orrery</mark> frame?",
      },
    ]);
    await renderPalette();
    await searchFor(user, "orrery");
    const option = screen.getByRole("option");
    await waitFor(() => expect(option.querySelector("strong")?.textContent).toBe("both"));
    const shown = option.textContent ?? "";
    const shownAnswer = shown.slice(shown.indexOf("Keep both frames."));
    expect(shown).not.toContain("zenithward");
    expect(shownAnswer).toBe(
      `Keep both frames. ${"The meridian ring stays level. ".repeat(8)}The meridian…`
    );
  });

  test("SRC-8 a hit's row is its record's preview trigger", async () => {
    const user = userOnFakeClock();
    answerSearch([issueHit("LEGION-3")]);
    await renderPalette();
    await searchFor(user, "sextant");
    expect(screen.getByRole("option").getAttribute("data-dispatch-ref")).toBe(
      "dispatch://LEGION-3"
    );
  });
});

describe("messages", () => {
  test("SRC-10 below two characters it searches nothing and says so", async () => {
    const user = userOnFakeClock();
    const search = answerSearch([]);
    await renderPalette();
    expect(screen.getByText("Type at least 2 characters")).toBeDefined();
    await type(user, "a");
    await tick(MEANING_PAUSE_MS);
    expect(search).not.toHaveBeenCalled();
    expect(screen.getByText("Type at least 2 characters")).toBeDefined();
  });

  test("SRC-11 names the limit instead of searching over it, and searches at it", async () => {
    const user = userOnFakeClock();
    const search = answerSearch([]);
    await renderPalette();
    await type(user, "x".repeat(SEARCH_QUERY_MAX + 1));
    expect(
      screen.getByText(
        `Search with a short phrase: ${SEARCH_QUERY_MAX + 1} characters is over the ${SEARCH_QUERY_MAX}-character limit`
      )
    ).toBeDefined();
    await tick(MEANING_PAUSE_MS);
    expect(search).not.toHaveBeenCalled();
    await type(user, "x".repeat(SEARCH_QUERY_MAX));
    expect(screen.queryByText(/-character limit$/)).toBeNull();
    await waitFor(() =>
      expect(search).toHaveBeenCalledWith(
        "x".repeat(SEARCH_QUERY_MAX),
        { keywords_only: true },
        aborts
      )
    );
  });

  test("SRC-12 says it is searching while the search is out", async () => {
    const user = userOnFakeClock();
    const search = spyOn(api, "search").mockReturnValue(new Promise<SearchResponse>(() => {}));
    cleanups.push(() => search.mockRestore());
    await renderPalette();
    await user.click(box());
    await user.paste("sextant");
    expect(screen.getByText("Searching…")).toBeDefined();
  });

  test("SRC-13 a failed search says so, and its Retry searches again", async () => {
    const user = userOnFakeClock();
    const search = spyOn(api, "search").mockRejectedValue(new Error("500"));
    cleanups.push(() => search.mockRestore());
    await renderPalette();
    await type(user, "sextant");
    expect(await screen.findByRole("alert")).toHaveTextContent("Search failed.");
    // Past the meaning tier too, so the one search after this is the Retry's.
    await tick(MEANING_PAUSE_MS);
    const asked = search.mock.calls.length;
    await user.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(search.mock.calls.length).toBe(asked + 1));
  });

  test("SRC-14 a search that finds nothing says so in the person's words", async () => {
    const user = userOnFakeClock();
    answerSearch([]);
    await renderPalette();
    await type(user, "orrery");
    expect(await screen.findByText('No results for "orrery"')).toBeDefined();
  });

  test("SRC-15 the operator forms are offered, and the answer says which the query uses", async () => {
    const user = userOnFakeClock();
    const search = spyOn(api, "search").mockResolvedValue({
      ...searchAnswer(results),
      query: { broadened: false, operators: [SEARCH_OPERATOR_PHRASE, SEARCH_OPERATOR_EXCLUDE] },
    });
    cleanups.push(() => search.mockRestore());
    await renderPalette();
    await searchFor(user, '"brass sextant" -steel');
    // The forms are the field's help, shown on asking.
    expect(screen.queryByRole("list", { name: "What the words can do" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "What the words can do" }));
    const forms = screen.getByRole("list", { name: "What the words can do" });
    const inUse = (name: string) =>
      forms.querySelector(`[data-operator="${name}"]`)?.getAttribute("data-in-use");
    expect(forms.textContent).toContain('"two words"');
    expect(forms.textContent).toContain("this OR that");
    expect(forms.textContent).toContain("-word");
    await waitFor(() => expect(inUse("phrase")).toBe("true"));
    expect(inUse("exclude")).toBe("true");
    expect(inUse("or")).toBe("false");
    expect(screen.queryByTestId("search-degraded")).toBeNull();
  });

  test("SRC-16 says meaning search is not running, and still shows the hits", async () => {
    const user = userOnFakeClock();
    const search = spyOn(api, "search").mockResolvedValue({
      ...searchAnswer(results),
      degraded: "embedder_unavailable",
    });
    cleanups.push(() => search.mockRestore());
    await renderPalette();
    await searchFor(user, "sextant");
    expect((await screen.findByTestId("search-degraded")).textContent).toBe(
      "Searching words only: meaning search is not running, so a hit that uses other words may be missing."
    );
    expect(screen.getAllByRole("option")).toHaveLength(3);
  });

  test("SRC-17 a project list that failed to load says so under a query, with a Retry", async () => {
    const user = userOnFakeClock();
    answerSearch([issueHit("LEGION-3")]);
    answerReads(["/api/v1/projects"], () => json({ code: "INTERNAL", error: "down" }, 500));
    await renderPalette();
    await searchFor(user, "sextant");
    await waitFor(() => expect(screen.getByText("Could not load projects.")).toBeDefined());
    expect(screen.getByRole("button", { name: "Retry" })).toBeDefined();
  });

  test("SRC-18 the keys that drive the palette are named at its foot", async () => {
    await renderPalette();
    expect(screen.getByTestId("search-keyboard-hints").textContent).toBe(
      "↑↓to moveEnterto openEscto close"
    );
  });
});

describe("keys", () => {
  test("SRC-20 the arrows move the highlight, which the box names, and Enter opens the row in it", async () => {
    const user = userOnFakeClock();
    answerSearch(results);
    await renderPalette();
    const input = await searchFor(user, "sextant");
    const [first, second] = optionIds();
    expect(input.getAttribute("aria-activedescendant")).toBe(first ?? "");
    expect(document.getElementById(first ?? "")?.getAttribute("aria-selected")).toBe("true");
    await user.keyboard("{ArrowDown}");
    expect(input.getAttribute("aria-activedescendant")).toBe(second ?? "");
    await user.keyboard("{ArrowUp}");
    await user.keyboard("{Enter}");
    expect(route()).toBe("/issues/LEGION-2/spec?q=sextant");
  });

  test("SRC-21 a refetch that re-ranks the hits leaves the highlight on its hit", async () => {
    const user = userOnFakeClock();
    const [first, second] = [issueHit("LEGION-3"), issueHit("LEGION-4")];
    const search = answerSearch([first, second]);
    const client = await renderPalette();
    const input = await searchFor(user, "sextant");
    expect(input.getAttribute("aria-activedescendant")).toBe(optionIdOf(first));
    search.mockResolvedValue(searchAnswer([second, first]));
    await act(async () => {
      await client.refetchQueries();
    });
    await waitFor(() => expect(optionIds()).toEqual([optionIdOf(second), optionIdOf(first)]));
    expect(input.getAttribute("aria-activedescendant")).toBe(optionIdOf(first));
  });

  test("SRC-22 a re-rank that drops the highlighted hit leaves no row highlighted, and Enter opens nothing", async () => {
    const user = userOnFakeClock();
    const [first, second] = [issueHit("LEGION-3"), issueHit("LEGION-4")];
    const search = spyOn(api, "search").mockImplementation((_query, options = {}) =>
      Promise.resolve(searchAnswer(options.keywords_only === true ? [first, second] : [first]))
    );
    cleanups.push(() => search.mockRestore());
    await renderPalette();
    const input = await searchFor(user, "sextant");
    await user.keyboard("{ArrowDown}");
    expect(input.getAttribute("aria-activedescendant")).toBe(optionIdOf(second));
    await tick(MEANING_PAUSE_MS);
    await waitFor(() => expect(optionIds()).toEqual([optionIdOf(first)]), { timeout: 3000 });
    expect(input.getAttribute("aria-activedescendant")).toBeNull();
    await user.keyboard("{Enter}");
    expect(route()).toBe("/");
    await user.keyboard("{ArrowDown}");
    await user.keyboard("{Enter}");
    expect(route()).toBe("/issues/LEGION-3");
  });

  test("SRC-23 Escape closes it, wherever the focus is", async () => {
    const user = userOnFakeClock();
    let closed = 0;
    await renderPalette({ onClose: () => (closed += 1) });
    (document.activeElement as HTMLElement | null)?.blur();
    await user.keyboard("{Escape}");
    expect(closed).toBe(1);
  });

  test("SRC-24 $mod+k closes it", async () => {
    const user = userOnFakeClock();
    let closed = 0;
    await renderPalette({ onClose: () => (closed += 1) });
    await user.click(box());
    await user.keyboard("{Control>}k{/Control}");
    expect(closed).toBe(1);
  });

  test("SRC-25 a move to another address closes it, and the page settling its own address does not", async () => {
    const user = userOnFakeClock();
    let closed = 0;
    await renderPalette({
      control: <Navigator replace to="/projects/LEGION/issues" />,
      entries: ["/projects/LEGION"],
      onClose: () => (closed += 1),
    });
    await user.click(screen.getByRole("button", { name: "Move" }));
    await waitFor(() => expect(route()).toBe("/projects/LEGION/issues"));
    expect(closed).toBe(0);
    unmountAll();

    await renderPalette({
      control: <Navigator to="/issues/LEGION-9" />,
      onClose: () => (closed += 1),
    });
    await user.click(screen.getByRole("button", { name: "Move" }));
    await waitFor(() => expect(closed).toBe(1));
    unmountAll();

    await renderPalette({
      control: <Navigator to={-1} />,
      entries: ["/projects/LEGION", "/issues/LEGION-9"],
      index: 1,
      onClose: () => (closed += 1),
    });
    await user.click(screen.getByRole("button", { name: "Move" }));
    await waitFor(() => expect(closed).toBe(2));
    unmountAll();

    await renderPalette({
      control: <Link to="/issues/CORE-1">Open the issue</Link>,
      entries: ["/issues/CORE-1"],
      onClose: () => (closed += 1),
    });
    await user.click(screen.getByRole("link", { name: "Open the issue" }));
    await waitFor(() => expect(closed).toBe(3));
  });

  test("SRC-26 a chosen command runs once the palette has closed and the focus is back on what opened it", async () => {
    const user = userOnFakeClock();
    const whenRun: { focused?: Element | null; open?: boolean } = {};
    cleanups.push(
      appKeymap.register("global", [
        {
          id: "close",
          keys: [],
          label: "Close issue",
          run: () => {
            whenRun.focused = document.activeElement;
            whenRun.open = screen.queryByRole("dialog", { name: "Search" }) !== null;
          },
        },
      ])
    );
    answerSearch([]);
    await renderPalette({ closed: true });
    const opener = screen.getByRole("button", { name: "Open search" });
    await user.click(opener);
    await type(user, "clo");
    await user.keyboard("{Enter}");
    await waitFor(() => expect(whenRun.open).toBe(false));
    expect(whenRun.focused).toBe(opener);
  });

  test("SRC-27 the box and its keys work before the rows' code arrives: Enter runs the row in front", async () => {
    const user = userOnFakeClock();
    const ran: string[] = [];
    registerClose(ran);
    // The module as a first page load runs it, its rows' code not yet arrived.
    const specifier = `./search-palette?arrival=${Date.now()}`;
    const fresh: typeof PaletteModule = await import(specifier);
    // Its rows' code is held: the palette works with the box alone.
    void fresh.loadPaletteView(() => new Promise(() => {}));
    answerSearch([]);
    await renderPalette({ Palette: fresh.SearchPalette });
    expect(screen.queryByTestId("search-keyboard-hints")).toBeNull();
    await type(user, "clo");
    expect(box().value).toBe("clo");
    expect(screen.queryByRole("listbox")).toBeNull();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(ran).toEqual(["close"]));
  });

  test("SRC-28 while the search is out, the arrows walk only the rows above the More actions", async () => {
    const user = userOnFakeClock();
    const ran: string[] = [];
    registerClose(ran);
    const hit = issueHit("LEGION-3");
    const answer = Promise.withResolvers<SearchResponse>();
    const search = spyOn(api, "search").mockReturnValue(answer.promise);
    cleanups.push(() => search.mockRestore());
    await renderPalette();
    const input = await type(user, "issue");
    await waitFor(() => expect(search).toHaveBeenCalled());
    expect(optionIds()).toEqual([CLOSE_ROW]);
    await user.keyboard("{ArrowDown}");
    expect(input.getAttribute("aria-activedescendant")).toBeNull();
    await user.keyboard("{Enter}");
    expect(ran).toEqual([]);
    await act(async () => answer.resolve(searchAnswer([hit])));
    await waitFor(() => expect(optionIds()).toEqual([optionIdOf(hit), CLOSE_ROW]));
    expect(input.getAttribute("aria-activedescendant")).toBe(optionIdOf(hit));
  });
});

describe("commands", () => {
  test("SRC-30 an empty box lists the recent items, then the actions, each with its keys", async () => {
    window.localStorage.setItem(
      "dispatch.search.recents:reader",
      JSON.stringify([{ label: "LEGION-7 Orrery", path: "/issues/LEGION-7" }])
    );
    answerReads(["/auth/whoami"], () => json({ kind: "user", login: "reader" }));
    cleanups.push(
      appKeymap.register("global", [
        { id: "create", keys: "c", label: "Create issue", run: () => {} },
      ])
    );
    await renderPalette({ seed: (client) => client.prefetchQuery(whoAmIQuery()) });
    expect(optionIds()).toEqual([
      "search-option-recent-/issues/LEGION-7",
      "search-option-action-global-create",
    ]);
    expect(screen.getByRole("option", { name: "LEGION-7 Orrery" })).toBeDefined();
    const create = document.getElementById("search-option-action-global-create");
    expect(create?.querySelector("kbd")?.textContent).toBe("C");
    expect(screen.getByText("Recent")).toBeDefined();
    expect(screen.getByText("Actions")).toBeDefined();
  });

  test("SRC-31 a query found inside an action's label lists it below the hits, and Enter opens the first hit", async () => {
    const user = userOnFakeClock();
    const ran: string[] = [];
    registerClose(ran);
    const hit = issueHit("LEGION-3");
    answerSearch([hit]);
    await renderPalette();
    const input = await type(user, "issue");
    await waitFor(() => expect(optionIds()).toEqual([optionIdOf(hit), CLOSE_ROW]));
    expect(screen.getByText("More actions")).toBeDefined();
    expect(input.getAttribute("aria-activedescendant")).toBe(optionIdOf(hit));
    await user.keyboard("{Enter}");
    expect(route()).toBe("/issues/LEGION-3");
    expect(ran).toEqual([]);
  });

  test("SRC-32 a query that starts an action's label lists it above the hits, and Enter runs it", async () => {
    const user = userOnFakeClock();
    const ran: string[] = [];
    registerClose(ran);
    const hit = issueHit("LEGION-3");
    answerSearch([hit]);
    await renderPalette();
    const input = await type(user, "clo");
    await waitFor(() => expect(optionIds()).toEqual([CLOSE_ROW, optionIdOf(hit)]));
    expect(input.getAttribute("aria-activedescendant")).toBe(CLOSE_ROW);
    await user.keyboard("{Enter}");
    await waitFor(() => expect(ran).toEqual(["close"]));
    expect(route()).toBe("/");
  });

  test("SRC-33 a query naming a project lists it, and Enter opens the project", async () => {
    const user = userOnFakeClock();
    answerSearch([]);
    const projects: Partial<Project>[] = [
      { key: "CORE", name: "Core platform" },
      { key: "ORB", name: "Orbit" },
    ];
    answerReads(["/api/v1/projects"], () => json(projects));
    await renderPalette();
    await type(user, "core");
    await waitFor(() => expect(optionIds()).toEqual(["search-option-project-CORE"]));
    expect(screen.getByRole("option").textContent).toBe("Core platformCORE");
    await user.keyboard("{Enter}");
    expect(route()).toBe("/projects/CORE");
  });
});

describe("filters", () => {
  test("SRC-40 a chip narrows the search, reads back in the person's words, and comes off again", async () => {
    const user = userOnFakeClock();
    const search = answerSearch(results);
    await renderPalette();
    await searchFor(user, "sextant");
    expect(search).toHaveBeenLastCalledWith("sextant", { keywords_only: true }, aborts);
    // No field is a control of its own before the results: the Filter button lists them.
    expect(screen.queryByRole("button", { name: "Status" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Filter" }));
    await user.click(screen.getByRole("button", { name: "Status" }));
    await user.click(screen.getByRole("button", { name: "In progress" }));
    await waitFor(() =>
      expect(search).toHaveBeenLastCalledWith(
        "sextant",
        { keywords_only: true, status: "in_progress" },
        aborts
      )
    );
    const chip = screen.getByTestId("search-filters").querySelector("[data-slot=filter-chip]");
    expect(chip?.textContent).toBe("StatusisIn progress");
    await user.click(
      screen.getByRole("button", { name: "Remove the filter Status is In progress" })
    );
    await waitFor(() =>
      expect(
        screen.getByTestId("search-filters").querySelector("[data-slot=filter-chip]")
      ).toBeNull()
    );
    await user.click(screen.getByRole("button", { name: "Filter" }));
    expect(screen.getByRole("button", { name: "Status" })).toBeDefined();
  });

  test("SRC-41 the page's project is the search's context, not a chip narrowing it", async () => {
    const user = userOnFakeClock();
    const search = answerSearch(results);
    await renderPalette({ entries: ["/projects/LEGION/issues"] });
    await searchFor(user, "sextant");
    expect(search).toHaveBeenLastCalledWith(
      "sextant",
      { keywords_only: true, number_project: "LEGION" },
      aborts
    );
    expect(screen.queryByRole("button", { name: /^Remove the filter Project/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Filter" }));
    expect(screen.getByRole("button", { name: "Project" })).toBeDefined();
  });

  test("SRC-42 an author is taken on Enter, not while it is typed", async () => {
    const user = userOnFakeClock();
    const search = answerSearch(results);
    await renderPalette();
    await searchFor(user, "sextant");
    await user.click(screen.getByRole("button", { name: "Filter" }));
    await user.click(screen.getByRole("button", { name: "Author" }));
    await user.click(screen.getByRole("searchbox", { name: "Author" }));
    await user.keyboard("ali");
    await tick(KEYSTROKE_DEBOUNCE_MS);
    expect(search).toHaveBeenLastCalledWith("sextant", { keywords_only: true }, aborts);
    await user.keyboard("ce{Enter}");
    await waitFor(() =>
      expect(search).toHaveBeenLastCalledWith(
        "sextant",
        { author: "alice", keywords_only: true },
        aborts
      )
    );
    expect(screen.getByRole("button", { name: "Remove the filter Author is alice" })).toBeDefined();
  });

  test("SRC-43 the Project menu lists the projects, and one picked narrows the search", async () => {
    const user = userOnFakeClock();
    const search = answerSearch(results);
    answerReads(["/api/v1/projects"], () => json([{ key: "CORE", name: "Core platform" }]));
    await renderPalette();
    await searchFor(user, "sextant");
    await user.click(screen.getByRole("button", { name: "Filter" }));
    await user.click(screen.getByRole("button", { name: "Project" }));
    await user.click(await screen.findByRole("button", { name: "CORE" }));
    await waitFor(() =>
      expect(search).toHaveBeenLastCalledWith(
        "sextant",
        { keywords_only: true, project: "CORE" },
        aborts
      )
    );
  });

  test("SRC-44 an updated-since day narrows the search to posts updated from that day's start", async () => {
    const user = userOnFakeClock();
    const search = answerSearch(results);
    await renderPalette();
    await searchFor(user, "sextant");
    await user.click(screen.getByRole("button", { name: "Filter" }));
    await user.click(screen.getByRole("button", { name: "Updated since" }));
    act(() => {
      fireEvent.change(screen.getByLabelText("Updated since"), {
        target: { value: "2026-10-01" },
      });
    });
    const since = new Date(2026, 9, 1).toISOString();
    await waitFor(() =>
      expect(search).toHaveBeenLastCalledWith(
        "sextant",
        { keywords_only: true, updated_since: since },
        aborts
      )
    );
    expect(screen.getByRole("button", { name: /^Remove the filter Updated since / })).toBeDefined();
    expect(screen.queryByLabelText("Updated since")).toBeNull();
  });
});

describe("scope", () => {
  test("SRC-50 the scope line names the issue the page is on, and nothing where the page names nothing", async () => {
    await renderPalette({ entries: ["/issues/LEGION-2"] });
    expect(screen.getByTestId("search-scope").textContent).toContain("Acting on LEGION-2");
    expect(screen.getByTestId("search-scope").textContent).toContain(
      "Backspacefor the whole project"
    );
    unmountAll();
    await renderPalette({ entries: ["/agents"] });
    expect(screen.queryByTestId("search-scope")).toBeNull();
  });

  test("SRC-51 Backspace on an empty box widens the scope to the project, and on words rubs out a letter", async () => {
    const user = userOnFakeClock();
    answerSearch([]);
    holdReads("/api/v1/issues/LEGION-2");
    await renderPalette({ entries: ["/issues/LEGION-2"] });
    await user.click(box());
    await user.keyboard("ab{Backspace}");
    expect(box().value).toBe("a");
    expect(screen.getByTestId("search-scope").textContent).toContain("Acting on LEGION-2");
    await user.keyboard("{Backspace}{Backspace}");
    expect(screen.getByTestId("search-scope").textContent).toContain(
      "Acting on the project LEGION"
    );
  });

  test("SRC-52 Tab narrows the scope to the block the writing cursor was in", async () => {
    const user = userOnFakeClock();
    function Editor() {
      return (
        <div contentEditable suppressContentEditableWarning data-testid="editor">
          <p {...{ [BLOCK_ID_ATTRIBUTE]: "b-1" }}>Calibrate the meridian ring</p>
        </div>
      );
    }
    const editorHost = render(<Editor />);
    cleanups.push(() => editorHost.unmount());
    const editor = screen.getByTestId("editor");
    act(() => editor.focus());
    const paragraph = editor.querySelector("p");
    if (paragraph?.firstChild !== null && paragraph?.firstChild !== undefined) {
      window.getSelection()?.collapse(paragraph.firstChild, 3);
    }
    await renderPalette({ entries: ["/issues/LEGION-2"] });
    expect(screen.getByTestId("search-scope").textContent).toContain("Tabfor the block");
    await user.click(box());
    await user.keyboard("{Tab}");
    expect(screen.getByTestId("search-scope").textContent).toContain(
      "Acting on the block “Calibrate the meridian ring”"
    );
  });
});

describe("offers", () => {
  test("SRC-60 words that matched nothing are offered as a new issue, at the foot and unhighlighted", async () => {
    const user = userOnFakeClock();
    answerSearch([]);
    answerReads(["/api/v1/settings/new-issue"], () =>
      json({ label: "", session: "", source: "default" })
    );
    await renderPalette({ entries: ["/projects/LEGION/issues"] });
    const input = await type(user, "orrery frame");
    await waitFor(() => expect(optionIds()).toEqual(["search-option-new-issue"]));
    expect(screen.getByRole("option").textContent).toBe("Make a new issue from “orrery frame”");
    expect(screen.getByText("New issue")).toBeDefined();
    expect(input.getAttribute("aria-activedescendant")).toBeNull();
  });

  test("SRC-61 words on a page whose issue an agent holds are offered to that agent, and pressing sends them and says so", async () => {
    const user = userOnFakeClock();
    answerSearch([issueHit("CORE-7")]);
    answerReads(["/api/v1/issues/CORE-7"], () =>
      json({
        claim: {
          actor: { id: "session-one", kind: "session", origin: { session_title: "Implementer" } },
          at: "2026-11-07T06:00:00Z",
        },
        holder_state: "live",
        key: "CORE-7",
        project: "CORE",
        status: "in_progress",
        title: "The rota",
      })
    );
    const send = spyOn(api, "createAgentMessage").mockResolvedValue({
      deliveries: [{ delivery: "aside", state: "sent" }],
    } as Awaited<ReturnType<typeof api.createAgentMessage>>);
    cleanups.push(() => send.mockRestore());
    await renderPalette({ entries: ["/issues/CORE-7"] });
    await type(user, "write the rota up");
    const offer = await screen.findByRole("option", { name: /Send this to the agent on CORE-7/ });
    expect(screen.getByText("This issue's agent")).toBeDefined();
    expect(send).not.toHaveBeenCalled();
    await user.click(offer);
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send.mock.calls[0]?.slice(0, 2)).toEqual([
      "session-one",
      { body: "CORE-7: write the rota up", delivery: "aside" },
    ]);
    await waitFor(() =>
      expect(screen.getByTestId("search-send-to-agent-said").textContent).toContain(
        "the agent on CORE-7"
      )
    );
    expect(screen.queryByRole("option", { name: /Send this to the agent/ })).toBeNull();
  });
});
