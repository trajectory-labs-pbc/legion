import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import { act, createEvent, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http } from "msw";
import { useLocation, useNavigate, useNavigationType } from "react-router-dom";

import { sessionKey } from "@/data/session";
import { usePriorityColumns } from "@/stores/priority-columns";
import type { Priorities, PriorityRow } from "@/upstream/contract";
import { prioritiesQuery } from "@/upstream/queries";
import { KeymapProvider } from "@/upstream/shell";
import { renderApp } from "../../../tests/app";
import { answerReads, json, waitFor } from "../../../tests/network";
import {
  answerRequests,
  DocumentRuntime,
  recordedEditors,
  warmMarkdownRenderer,
  writeAtEnd,
} from "../../../tests/upstream";
import { setWidth } from "../../../tests/viewport";
import { signedInClient } from "../../../tests/writes";
import { PrioritiesPage } from "./page";

// A row's excerpt is the projection the markdown engine makes of its description, so the engine
// is loaded before any row draws, as the shell loads it.
beforeAll(async () => {
  await warmMarkdownRenderer();
});

function priority(id: string, overrides: Partial<PriorityRow> = {}): PriorityRow {
  return {
    id,
    title: `Priority ${id}`,
    description: "",
    owner: "INFRA controller",
    rank: id,
    state: "live",
    made_at: "2026-11-01T00:00:00Z",
    made_by: { kind: "user", id: "alice" },
    work: {
      by_status: null,
      claimed: 0,
      closed_last_7_days: 0,
      newest_event_at: null,
      open_asks: 0,
    },
    ...overrides,
  };
}

function body(overrides: Partial<Priorities> = {}): Priorities {
  return {
    priorities: [],
    work_under_no_priority: { by_project: null, count: 0, issues: null },
    priority_work_parked: { by_priority: null, count: 0, issues: null },
    ...overrides,
  };
}

const THREE = body({
  priorities: [
    priority("legion-first", {
      title: "Legion works reliably first",
      description: "The first line.\n\nThe rest of it, which the peek shows.",
      owner: "INFRA controller",
      work: {
        by_status: { in_progress: 5, testing: 1, needs_review: 1, todo: 9, triage: 3 },
        claimed: 2,
        closed_last_7_days: 22,
        newest_event_at: "2026-11-11T10:00:00Z",
        open_asks: 1,
      },
    }),
    priority("linkage-closure", {
      title: "Linkage closure eval",
      owner: "BET controller",
      work: {
        by_status: { in_progress: 1, backlog: 2, icebox: 1 },
        claimed: 0,
        closed_last_7_days: 2,
        newest_event_at: null,
        open_asks: 0,
      },
    }),
    priority("oss-verify", { title: "OSS Verify", owner: "OSSV controller" }),
  ],
  work_under_no_priority: { by_project: { CORE: 4 }, count: 4, issues: null },
  priority_work_parked: { by_priority: { "linkage-closure": 3 }, count: 3, issues: null },
});

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  window.localStorage.clear();
  usePriorityColumns.setState({ shown: {} });
});

/** The address and how the router got there: `PUSH`, `REPLACE` or `POP`. */
function Where() {
  const { pathname, search } = useLocation();
  return <output>{`${useNavigationType()} ${pathname}${search}`}</output>;
}
const where = () => screen.getByRole("status").textContent;

/** The browser's Back. */
function Back() {
  const navigate = useNavigate();
  return (
    <button onClick={() => navigate(-1)} type="button">
      Back
    </button>
  );
}

/**
 * The page at `path` with the priorities `answer` gives, as a person (`writer`) or as a token,
 * which may not write. Each write is recorded; the issue listing is recorded too.
 */
async function draw(
  path: string,
  answer: Priorities = THREE,
  { writer = true }: { writer?: boolean } = {}
) {
  let current = answer;
  answerReads(["/api/v1/priorities"], () => json(current));
  const listing = answerReads(["/api/v1/issues"], () => json([]));
  answerReads(["/api/v1/me/state"], () => json({}));
  answerReads(["/api/v1/agents"], () => json([]));
  const patches: { id: string; body: unknown }[] = [];
  const creates: unknown[] = [];
  answerRequests(
    http.patch("/api/v1/priorities/:id", async ({ params, request }) => {
      patches.push({ id: String(params.id), body: await request.json() });
      return json(priority(String(params.id)));
    }),
    http.post("/api/v1/priorities", async ({ request }) => {
      creates.push(await request.json());
      return json(priority("new"));
    })
  );
  const client = signedInClient();
  if (!writer)
    client.setQueryData(sessionKey, { event_head: "0", kind: "token", login: "ci" } as never);
  const editors = recordedEditors();
  mounted.push(
    renderApp(
      <DocumentRuntime.Provider value={editors.runtime}>
        <KeymapProvider>
          <PrioritiesPage />
          <Where />
          <Back />
        </KeymapProvider>
      </DocumentRuntime.Provider>,
      { path, client }
    )
  );
  await waitFor(() => client.isFetching() === 0);
  /** Another person's write reaching the page, as the refresh an event makes does. */
  const writtenElsewhere = (id: string, overrides: Partial<PriorityRow>) => {
    current = {
      ...current,
      priorities: (current.priorities ?? []).map((row) =>
        row.id === id ? { ...row, ...overrides } : row
      ),
    };
    act(() => client.setQueryData(prioritiesQuery().queryKey, current));
  };
  return { client, creates, editors, listing, patches, writtenElsewhere };
}

const row = (name: string) => screen.getByRole("link", { name });
const rowBox = (name: string) => {
  const box = row(name).closest<HTMLElement>("[data-slot=list-row]");
  if (box === null) throw new Error(`no row ${name}`);
  return box;
};
const tab = (name: RegExp) => screen.getByRole("link", { name });

describe("the Priorities page", () => {
  test("PRL-1 one heading names the page, and the document's title", async () => {
    await draw("/priorities");
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Priorities",
    ]);
    expect(document.title).toBe("Priorities · Dispatch");
  });

  test("PRL-2 three tabs each read their count, and the title carries none", async () => {
    await draw("/priorities");
    const views = screen.getByRole("navigation", { name: "Priorities views" });
    expect(
      within(views)
        .getAllByRole("link")
        .map((link) => link.textContent)
    ).toEqual(["Order3", "Active under no priority4", "Priority work in backlog or icebox3"]);
    const header = document.querySelector("[data-slot=view-header]");
    expect(header?.querySelector(":scope > [data-slot=count]")).toBeNull();
  });

  test("PRL-2 below 768 px the tabs stand under the header in their short words", async () => {
    setWidth(390);
    await draw("/priorities");
    const strip = document.querySelector("[data-slot=view-tabs]");
    if (strip === null) throw new Error("no strip of tabs");
    expect(
      within(strip as HTMLElement)
        .getAllByRole("link")
        .map((link) => link.textContent)
    ).toEqual(["Order3", "No priority4", "Backlog, icebox3"]);
    expect(document.querySelector("[data-slot=view-header] nav")).toBeNull();
  });

  test("PRL-3 a tab chosen writes ?tab= with a push, keeps every other key, and Back returns", async () => {
    const user = userEvent.setup();
    await draw("/priorities?p.q=Linkage");
    await user.click(tab(/^Active under no priority/));
    expect(where()).toBe("PUSH /priorities?p.q=Linkage&tab=none");
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(where()).toBe("POP /priorities?p.q=Linkage");
    expect(row("#2 Linkage closure eval")).toBeDefined();
  });

  test("PRL-4 a click on the tab already chosen adds no entry", async () => {
    const user = userEvent.setup();
    await draw("/priorities?tab=none");
    await user.click(tab(/^Active under no priority/));
    expect(where()).not.toStartWith("PUSH");
    expect(where()).toEndWith("/priorities?tab=none");
  });

  test("PRL-5 an address naming a fault's tab opens on it", async () => {
    await draw("/priorities?tab=backlog");
    expect(tab(/^Priority work in backlog or icebox/).getAttribute("aria-current")).toBe("page");
    expect(
      await screen.findByRole("table", { name: /Priority work in backlog or icebox/ })
    ).toBeDefined();
    expect(screen.queryByRole("list", { name: "Priorities" })).toBeNull();
  });

  test("PRL-6 an unknown tab opens on the priorities and leaves the address by a replace", async () => {
    await draw("/priorities?tab=parked&p.q=OSS");
    await waitFor(() => where() === "REPLACE /priorities?p.q=OSS");
    expect(tab(/^Order/).getAttribute("aria-current")).toBe("page");
    expect(row("#3 OSS Verify")).toBeDefined();
  });

  test("PRL-7 only the chosen tab draws its content", async () => {
    await draw("/priorities?tab=none");
    expect(await screen.findByRole("table", { name: /Active under no priority/ })).toBeDefined();
    expect(screen.queryByRole("table", { name: /backlog or icebox/ })).toBeNull();
    expect(screen.queryByRole("list", { name: "Priorities" })).toBeNull();
  });

  test("PRL-8 each fault list asks the listing for its own issues", async () => {
    const none = await draw("/priorities?tab=none");
    await screen.findByRole("table", { name: /Active under no priority/ });
    await waitFor(() => none.listing.asked.length > 0);
    const asked = new URL(none.listing.asked[0] ?? "");
    expect(asked.searchParams.getAll("advances")).toEqual(["none"]);
    expect(asked.searchParams.getAll("status")).toEqual([
      "in_progress",
      "testing",
      "needs_review",
      "retro",
    ]);
    expect(asked.searchParams.get("open")).toBe("true");
    for (const view of mounted.splice(0)) view.unmount();
    const backlog = await draw("/priorities?tab=backlog");
    await screen.findByRole("table", { name: /backlog or icebox/ });
    await waitFor(() => backlog.listing.asked.length > 0);
    const parked = new URL(backlog.listing.asked[0] ?? "");
    expect(parked.searchParams.getAll("advances")).toEqual(["any"]);
    expect(parked.searchParams.getAll("status")).toEqual(["backlog", "icebox"]);
    expect(parked.searchParams.get("own")).toBe("true");
    expect(parked.searchParams.get("moved")).toBe("true");
  });
});

describe("a priority's row", () => {
  test("PRL-12 one row per priority in the server's order, each place read #N", async () => {
    await draw("/priorities");
    const list = screen.getByRole("list", { name: "Priorities" });
    expect(
      [...list.querySelectorAll("[data-slot=priority-place]")].map((place) => place.textContent)
    ).toEqual(["#1", "#2", "#3"]);
    expect(
      within(list)
        .getAllByRole("link")
        .map((link) => link.getAttribute("aria-label"))
    ).toEqual(["#1 Legion works reliably first", "#2 Linkage closure eval", "#3 OSS Verify"]);
  });

  test("PRL-13 a row is named #N title and links to the priority's own page, with no field", async () => {
    const user = userEvent.setup();
    await draw("/priorities");
    const link = row("#2 Linkage closure eval");
    expect(link.getAttribute("href")).toBe("/priorities/linkage-closure");
    expect(within(rowBox("#2 Linkage closure eval")).queryAllByRole("textbox")).toEqual([]);
    await user.click(link);
    expect(where()).toBe("PUSH /priorities/linkage-closure");
  });

  test("PRL-14 the title truncates on its one line and the link's name holds it whole", async () => {
    const title = `A long priority ${"word ".repeat(18).trim()}`;
    await draw("/priorities", body({ priorities: [priority("long", { title })] }));
    const link = row(`#1 ${title}`);
    expect(link.querySelector(".truncate")?.textContent).toContain(title);
  });

  test("PRL-15 a row shows its description's start in plain words, capped, its tooltip the excerpt", async () => {
    const long = `**Bold** start, then ${"more ".repeat(120)}`;
    await draw("/priorities", body({ priorities: [priority("one", { description: long })] }));
    const excerpt = await waitFor(
      () => document.querySelector("[data-slot=priority-excerpt]") !== null
    ).then(() => document.querySelector("[data-slot=priority-excerpt]"));
    const text = excerpt?.textContent ?? "";
    expect(text).toBe(`${`Bold start, then ${"more ".repeat(120)}`.slice(0, 400)}…`);
    expect(excerpt?.getAttribute("title")).toBe(text);
  });

  test("PRL-16 the owner is drawn as written, not as a person", async () => {
    await draw("/priorities");
    const owner = rowBox("#1 Legion works reliably first").querySelector(
      "[data-slot=priority-owner]"
    );
    expect(owner?.textContent).toBe("INFRA controller");
    expect(owner?.children).toHaveLength(0);
  });

  test("PRL-17 a row counts the work by its headers' names, and 0 shows muted", async () => {
    await draw("/priorities");
    const glyphs = (name: string) =>
      [...rowBox(name).querySelectorAll("[data-slot=priority-count] [aria-label]")].map((glyph) =>
        glyph.getAttribute("aria-label")
      );
    expect(glyphs("#1 Legion works reliably first")).toEqual([
      "Active: 7",
      "Triage, Todo: 12",
      "Backlog, icebox: 0",
    ]);
    const zero = rowBox("#1 Legion works reliably first").querySelector("[data-zero]");
    expect(zero?.textContent).toBe("0");
    expect(zero?.className).toContain("text-muted-foreground");
    expect(glyphs("#2 Linkage closure eval")).toEqual([
      "Active: 1",
      "Triage, Todo: 0",
      "Backlog, icebox: 3",
    ]);
  });

  test("PRL-18 what closed in 7 days opens hidden, shows when asked, and the choice is kept", async () => {
    const user = userEvent.setup();
    await draw("/priorities");
    const closed = () =>
      rowBox("#1 Legion works reliably first").querySelector('[aria-label="Closed, 7 days: 22"]');
    expect(closed()).toBeNull();
    await user.click(screen.getByRole("button", { name: "Display" }));
    await user.click(await screen.findByRole("menuitemcheckbox", { name: "Closed, 7 days" }));
    expect(closed()).not.toBeNull();
    expect(window.localStorage.getItem("tl-dispatch.priority-columns")).toContain('"closed":true');
    for (const view of mounted.splice(0)) view.unmount();
    await draw("/priorities");
    expect(closed()).not.toBeNull();
  });

  test("PRL-19 the newest event is a time, or Never", async () => {
    await draw("/priorities");
    expect(rowBox("#1 Legion works reliably first").querySelector("time")).not.toBeNull();
    expect(within(rowBox("#2 Linkage closure eval")).getByText("Never")).toBeDefined();
  });

  test("PRL-20 the list draws every row, with no pager", async () => {
    const many = Array.from({ length: 60 }, (_, at) => priority(`p-${at}`));
    await draw("/priorities", body({ priorities: many }));
    expect(screen.getAllByRole("listitem")).toHaveLength(60);
    expect(screen.queryByText(/of 60 priorities/)).toBeNull();
  });

  test("PRL-25 below 768 px a row keeps its place, its title and its newest event", async () => {
    setWidth(390);
    await draw("/priorities");
    const box = rowBox("#1 Legion works reliably first");
    expect(
      box.querySelector("[data-slot=priority-owner]")?.closest(".max-md\\:hidden")
    ).not.toBeNull();
    expect(
      box.querySelector("[data-slot=priority-count]")?.closest(".max-md\\:hidden")
    ).not.toBeNull();
    expect(box.querySelector("time")?.closest(".max-md\\:hidden")).toBeNull();
  });

  test("PRL-39 a refresh of the priorities read draws the rows and counts again", async () => {
    const { writtenElsewhere } = await draw("/priorities");
    writtenElsewhere("oss-verify", {
      title: "OSS Verify everywhere",
      work: { ...priority("x").work, by_status: { in_progress: 2 } },
    });
    expect(row("#3 OSS Verify everywhere")).toBeDefined();
    expect(
      rowBox("#3 OSS Verify everywhere").querySelector('[aria-label="Active: 2"]')
    ).not.toBeNull();
  });

  test("PRL-40 the page carries no estimate, forecast, percentage or written status", async () => {
    await draw("/priorities");
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/%|estimate|forecast|on track|at risk/i);
  });
});

describe("the list's view", () => {
  test("PRL-21 the Display menu sorts by any column either way, in p.sort, the order writing nothing", async () => {
    const user = userEvent.setup();
    await draw("/priorities");
    await user.click(screen.getByRole("button", { name: "Display" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "Owner" }));
    expect(where()).toBe("REPLACE /priorities?p.sort=owner");
    const names = () =>
      within(screen.getByRole("list", { name: "Priorities" }))
        .getAllByRole("link")
        .map((link) => link.getAttribute("aria-label"));
    expect(names()).toEqual([
      "#2 Linkage closure eval",
      "#1 Legion works reliably first",
      "#3 OSS Verify",
    ]);
    await user.click(screen.getByRole("menuitemradio", { name: "Descending" }));
    expect(where()).toBe("REPLACE /priorities?p.sort=-owner");
    expect(names()).toEqual([
      "#3 OSS Verify",
      "#1 Legion works reliably first",
      "#2 Linkage closure eval",
    ]);
    await user.click(screen.getByRole("menuitemradio", { name: "Ascending" }));
    await user.click(screen.getByRole("menuitemradio", { name: "Place" }));
    expect(where()).toBe("REPLACE /priorities");
  });

  test("PRL-22 an address's p.group stays in it untouched, and the list is not grouped", async () => {
    const user = userEvent.setup();
    await draw("/priorities?p.group=owner");
    expect(screen.queryByRole("button", { name: /^Collapse/ })).toBeNull();
    await user.type(screen.getByRole("searchbox", { name: "Search priorities" }), "O");
    expect(where()).toBe("REPLACE /priorities?p.group=owner&p.q=O");
  });

  test("PRL-23 an address's p.f filter stays in it untouched, and narrows nothing", async () => {
    const user = userEvent.setup();
    await draw("/priorities?p.f.owner=BET+controller");
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    await user.type(screen.getByRole("searchbox", { name: "Search priorities" }), "L");
    expect(where()).toBe("REPLACE /priorities?p.f.owner=BET+controller&p.q=L");
  });

  test("PRL-24 the search finds a priority by its title or owner, in p.q, or says none matches", async () => {
    const user = userEvent.setup();
    await draw("/priorities");
    const search = screen.getByRole("searchbox", { name: "Search priorities" });
    expect(search.getAttribute("placeholder")).toBe("Search");
    expect(search.getAttribute("title")).toBe("Title, owner");
    await user.type(search, "BET");
    expect(where()).toBe("REPLACE /priorities?p.q=BET");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(row("#2 Linkage closure eval")).toBeDefined();
    await user.clear(search);
    await user.type(search, "verify");
    expect(row("#3 OSS Verify")).toBeDefined();
    await user.type(search, "zzz");
    expect(screen.getByText("No priorities match these filters.")).toBeDefined();
  });
});

describe("the peek", () => {
  test("PRL-26 a row opens in the peek with its description, and no work is read", async () => {
    const { listing } = await draw("/priorities?item=legion-first");
    const peek = screen.getByRole("region", { name: "Peek" });
    expect(within(peek).getByText("Legion works reliably first")).toBeDefined();
    await waitFor(() => within(peek).queryByText(/The rest of it/) !== null);
    expect(within(peek).queryByRole("region", { name: "Work" })).toBeNull();
    expect(listing.asked.filter((url) => url.includes("advances="))).toEqual([]);
  });

  test("PRL-27 a person writes the description under the prompt that says none is written", async () => {
    const user = userEvent.setup();
    const { editors, patches } = await draw("/priorities?item=oss-verify");
    const { box, handle } = await editors.named("Description of #3");
    expect(screen.getByText("No description is written. Write one below.")).toBeDefined();
    expect(box.textContent).toBe("");
    handle.view.focus();
    writeAtEnd(handle, "What it is.");
    await user.tab();
    await waitFor(() => patches.length === 1);
    expect(patches[0]).toEqual({
      id: "oss-verify",
      body: { description: "What it is.\n", expected: { description: "" } },
    });
  });

  test("a person's description editor in the peek draws its text in the read view's compact type", async () => {
    const { editors } = await draw("/priorities?item=oss-verify");
    const { box } = await editors.named("Description of #3");
    expect(box.closest(".legion-markdown[data-size='compact']")).not.toBeNull();
  });

  test("PRL-29 the reader's kept text stands above the list once its peek closes, and Use writes it", async () => {
    const user = userEvent.setup();
    const { editors, patches, writtenElsewhere } = await draw("/priorities?item=linkage-closure");
    const { handle } = await editors.named("Description of #2");
    handle.view.focus();
    writeAtEnd(handle, "Mine.");
    // Another person's description reaches the page before the typing rests.
    writtenElsewhere("linkage-closure", { description: "Written elsewhere." });
    const notice = () =>
      screen.queryByRole("alert", { name: "Description of #2, changed by another person" });
    expect(notice()).not.toBeNull();
    await user.click(screen.getByRole("button", { name: "Close peek" }));
    await waitFor(() => screen.queryByRole("region", { name: "Peek" }) === null);
    const kept = notice();
    if (kept === null) throw new Error("no notice above the list");
    expect(kept.closest("[data-slot=kept-notices]")).not.toBeNull();
    expect(within(kept).getByText(/Mine\./)).toBeDefined();
    expect(patches).toEqual([]);
    await user.click(within(kept).getByRole("button", { name: "Use my text" }));
    await waitFor(() => patches.length === 1);
    expect(patches[0]).toEqual({
      id: "linkage-closure",
      body: { description: "Mine.\n", expected: { description: "Written elsewhere." } },
    });
  });
});

describe("the order's moves", () => {
  test("PRL-31 dragging a row by its grip onto another writes the place it landed", async () => {
    const { patches } = await draw("/priorities");
    const grip = within(rowBox("#3 OSS Verify")).getByRole("button", {
      name: "Move #3 OSS Verify: drag it, or press the up and down arrows",
    });
    const setData = mock(() => {});
    const start = createEvent.dragStart(grip, { dataTransfer: { setData } }) as DragEvent;
    fireEvent(grip, start);
    expect(setData).toHaveBeenCalledWith("text/plain", "oss-verify");
    expect(start.dataTransfer?.effectAllowed).toBe("move");
    const first = rowBox("#1 Legion works reliably first");
    const over = createEvent.dragOver(first, { dataTransfer: {} }) as DragEvent;
    fireEvent(first, over);
    expect(over.dataTransfer?.dropEffect).toBe("move");
    expect(over.defaultPrevented).toBe(true);
    const drop = createEvent.drop(first, { dataTransfer: {} });
    fireEvent(first, drop);
    expect(drop.defaultPrevented).toBe(true);
    await waitFor(() => patches.length === 1);
    expect(patches[0]).toEqual({ id: "oss-verify", body: { rank: { before: "legion-first" } } });
  });

  test("PRL-32 the arrows on the focused grip move the priority one place, not the highlight", async () => {
    const user = userEvent.setup();
    const { patches } = await draw("/priorities");
    within(rowBox("#1 Legion works reliably first"))
      .getByRole("button", { name: /^Move #1 / })
      .focus();
    await user.keyboard("{ArrowDown}");
    await waitFor(() => patches.length === 1);
    expect(patches[0]).toEqual({
      id: "legion-first",
      body: { rank: { after: "linkage-closure" } },
    });
    expect(document.querySelector("[data-highlighted]")).toBeNull();
  });

  test("PRL-33 the grip is named for its row, and drawn only while the list shows the order", async () => {
    const user = userEvent.setup();
    await draw("/priorities");
    const grips = () => document.querySelectorAll("[data-slot=priority-grip]");
    expect([...grips()].map((grip) => grip.getAttribute("aria-label"))).toEqual([
      "Move #1 Legion works reliably first: drag it, or press the up and down arrows",
      "Move #2 Linkage closure eval: drag it, or press the up and down arrows",
      "Move #3 OSS Verify: drag it, or press the up and down arrows",
    ]);
    await user.type(screen.getByRole("searchbox", { name: "Search priorities" }), "O");
    expect(grips()).toHaveLength(0);
    await user.clear(screen.getByRole("searchbox", { name: "Search priorities" }));
    expect(grips()).toHaveLength(3);
    await user.click(screen.getByRole("button", { name: "Display" }));
    await user.click(await screen.findByRole("menuitemradio", { name: "Descending" }));
    expect(grips()).toHaveLength(0);
  });
});

describe("the list's keys", () => {
  test("PRL-34 j and k walk the rows and Enter opens the priority's page with a push", async () => {
    const user = userEvent.setup();
    await draw("/priorities");
    await user.keyboard("j");
    expect(rowBox("#1 Legion works reliably first").hasAttribute("data-highlighted")).toBe(true);
    await user.keyboard("j");
    await user.keyboard("j");
    await user.keyboard("k");
    expect(rowBox("#2 Linkage closure eval").hasAttribute("data-highlighted")).toBe(true);
    await user.keyboard("{Enter}");
    expect(where()).toBe("PUSH /priorities/linkage-closure");
  });

  test("PRL-35 x selects nothing", async () => {
    const user = userEvent.setup();
    await draw("/priorities");
    await user.keyboard("j");
    await user.keyboard("x");
    expect(document.querySelector("[data-selected]")).toBeNull();
    expect(screen.queryAllByRole("checkbox")).toEqual([]);
  });
});

describe("a new priority", () => {
  test("PRL-36 New priority opens a form that trims, waits for a title, caps it, and adds it", async () => {
    const user = userEvent.setup();
    const { creates } = await draw("/priorities");
    await user.click(screen.getByRole("button", { name: "New priority" }));
    const form = screen.getByRole("form", { name: "New priority" });
    const title = within(form).getByRole("textbox", { name: "Title of the new priority" });
    expect(title.getAttribute("placeholder")).toBe("What the new priority is");
    expect(title.getAttribute("maxlength")).toBe("1000");
    const add = within(form).getByRole("button", { name: "Add priority" });
    expect(add.hasAttribute("disabled")).toBe(true);
    await user.type(title, "   ");
    expect(add.hasAttribute("disabled")).toBe(true);
    await user.type(title, "Ship the fleet  ");
    await user.click(add);
    await waitFor(() => creates.length === 1);
    expect(creates[0]).toEqual({ title: "Ship the fleet" });
    expect(screen.queryByRole("form", { name: "New priority" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "New priority" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("form", { name: "New priority" })).toBeNull();
    expect(creates).toHaveLength(1);
  });

  test("PRL-37 a reader who is not a person sees no New priority, no grip and no editor", async () => {
    const { editors } = await draw("/priorities?item=oss-verify", THREE, { writer: false });
    expect(screen.queryByRole("button", { name: "New priority" })).toBeNull();
    expect(document.querySelectorAll("[data-slot=priority-grip]")).toHaveLength(0);
    const peek = screen.getByRole("region", { name: "Peek" });
    await waitFor(
      () => editors.handles.length > 0 || within(peek).queryByText(/description/i) !== null
    );
    for (const handle of editors.handles) expect(handle.view.editable).toBe(false);
  });

  test("PRL-38 with no priority the page says the server's sentence and offers a person New priority", async () => {
    const user = userEvent.setup();
    await draw("/priorities", body({ empty: "Nothing ranks the work yet." }));
    expect(screen.getByText("Nothing ranks the work yet.")).toBeDefined();
    const offers = screen.getAllByRole("button", { name: "New priority" });
    await user.click(offers[offers.length - 1] as HTMLElement);
    expect(screen.getByRole("form", { name: "New priority" })).toBeDefined();
    for (const view of mounted.splice(0)) view.unmount();
    await draw("/priorities", body(), { writer: false });
    expect(screen.getByText("No priority has been written yet.")).toBeDefined();
    expect(screen.queryByRole("button", { name: "New priority" })).toBeNull();
  });
});
