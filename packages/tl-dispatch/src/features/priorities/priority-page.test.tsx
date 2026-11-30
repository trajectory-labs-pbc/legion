import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from "bun:test";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http } from "msw";
import { useLocation, useNavigate } from "react-router-dom";

import { sessionKey } from "@/data/session";
import { PageRoutes } from "@/navigation/route-tree";
import type { IssueSummary, Priorities, PriorityRow } from "@/upstream/contract";
import { KeymapProvider } from "@/upstream/shell";
import { RefPreviewHost } from "@/upstream/widgets/ref-preview";
import { PendingWritesIndicator } from "@/upstream/widgets/status";
import { renderApp } from "../../../tests/app";
import { answerReads, holdReads, json, readFailed, waitFor } from "../../../tests/network";
import {
  answerRequests,
  DocumentRuntime,
  displayTree,
  realClock,
  recordedEditors,
  stopTheLateWrite,
  tick,
  userOnFakeClock,
  warmMarkdownRenderer,
  writeAtEnd,
} from "../../../tests/upstream";
import { signedInClient } from "../../../tests/writes";

// The description draws through the shared renderer, whose Markdown engine loads lazily.
beforeAll(async () => {
  await warmMarkdownRenderer();
});

function priority(id: string, overrides: Partial<PriorityRow> = {}): PriorityRow {
  return {
    id,
    title: `Priority ${id}`,
    description: "",
    owner: "BET and LINUX controllers",
    rank: id,
    state: "live",
    made_at: "2026-11-10T09:00:00Z",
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

/** A title as long as the longest the server holds, which the page reads whole. */
const LONG_TITLE =
  "Rocq and Lean speed work restarted, with every speedrun measured again against the baseline";

const BODY: Priorities = {
  priorities: [
    priority("legion-first", { title: "Legion works reliably first", owner: "INFRA controller" }),
    priority("rocq-lean", {
      title: LONG_TITLE,
      description: "Speedruns run again.",
      work: {
        by_status: { in_progress: 2, testing: 1, todo: 11, backlog: 4, icebox: 1 },
        claimed: 1,
        closed_last_7_days: 9,
        newest_event_at: "2026-11-11T08:00:00Z",
        open_asks: 0,
      },
    }),
    priority("runbook", { title: "The fleet has a runbook", owner: "" }),
  ],
  work_under_no_priority: { by_project: null, count: 0, issues: null },
  priority_work_parked: { by_priority: null, count: 0, issues: null },
};

function issue(key: string, advances: string[]): IssueSummary {
  return {
    key,
    advances: advances.map((id) => ({ id, inherited: false })),
    advances_revision: 0,
    title: `Work ${key}`,
    status: "in_progress",
    priority: null,
    rank: key,
    labels: [],
    parent: null,
    blocked_by: [],
    assignee: null,
    claim: null,
    components: { mode: "inherit", ids: [], unknown: [], reason: null, inherited_from: null },
    route: null,
    repo: null,
    resolved_repo: null,
    route_status: null,
    route_holder: null,
    route_status_reason: null,
    last_seq: 2,
    open_asks: 0,
    progress: { tasks: null, children: null },
    primary_artifact_id: "spec",
    closed_at: null,
    created_by: { kind: "user", id: "alice" },
    created_at: "2026-11-01T00:00:00Z",
    updated_at: "2026-11-01T00:00:00Z",
  };
}

// The unit DOM has no layout engine, so upstream's table, which draws the rows its scroll box
// holds, is given that box's height alone, as upstream's own tests give it.
const clientHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientHeight");
beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get(this: HTMLElement) {
      return this.dataset.testid === "issues-table-scroll"
        ? 600
        : (clientHeight?.get?.call(this) ?? 0);
    },
  });
});

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  window.localStorage.clear();
  if (clientHeight) Object.defineProperty(HTMLElement.prototype, "clientHeight", clientHeight);
  else Reflect.deleteProperty(HTMLElement.prototype, "clientHeight");
});

/** Where the app's address is, as the router holds it. */
const where = { path: "" };
function Where(): null {
  const location = useLocation();
  where.path = `${location.pathname}${location.search}`;
  return null;
}

/** A way to another address inside the app, as a link elsewhere on the screen gives. */
function GoTo({ path }: { path: string }) {
  const navigate = useNavigate();
  return (
    <button onClick={() => navigate(path)} type="button">
      {`Go to ${path}`}
    </button>
  );
}

/** A read's answer, or `undefined` to keep it pending. */
type Answer = () => Response | undefined;

/** The answer to the change `body` of the priority `id`: by default, the priority as it stands. */
type PatchAnswer = (id: string, body: unknown) => Response | Promise<Response>;

/** The addresses the test goes to as a link elsewhere on the screen would. */
const ELSEWHERE = ["/priorities/legion-first", "/priorities/rocq-lean", "/priorities/not-written"];

/**
 * The app's routes at `path`, with the priorities `priorities` answers, the open work `issues`
 * holds, as a person (`writer`) or as a token, which may not write. Each change of a priority is
 * recorded, and answered as `patch` answers it; the shell's line of pending changes stands beside
 * the page.
 */
function draw(
  path = "/priorities/rocq-lean",
  {
    priorities = () => json(BODY),
    issues = [],
    writer = true,
    patch = (id) => json(priority(id)),
  }: { priorities?: Answer; issues?: IssueSummary[]; writer?: boolean; patch?: PatchAnswer } = {}
) {
  const reads = answerReads(["/api/v1/priorities"], priorities);
  answerReads(["/api/v1/issues"], (url) => {
    const advances = new URL(url).searchParams.get("advances");
    return json(issues.filter((row) => row.advances?.some((relation) => relation.id === advances)));
  });
  answerReads(["/api/v1/priorities/:id/history"], () => json([]));
  answerReads(["/api/v1/me/state"], () => json({}));
  answerReads(["/api/v1/agents"], () => json([]));
  // An issue's own page, which a key opens, is not under test here.
  holdReads("/api/v1/issues/:key", "/api/v1/issues/:key/*");
  const patches: { id: string; body: unknown }[] = [];
  answerRequests(
    http.patch("/api/v1/priorities/:id", async ({ params, request }) => {
      const body: unknown = await request.json();
      patches.push({ id: String(params.id), body });
      return patch(String(params.id), body);
    })
  );
  const client = signedInClient();
  // Any principal that is not a person reads and writes nothing (`useIsHuman`).
  if (!writer)
    client.setQueryData([...sessionKey], { event_head: "0", kind: "token", login: "ci" });
  const editors = recordedEditors();
  mounted.push(
    renderApp(
      <DocumentRuntime.Provider value={editors.runtime}>
        <KeymapProvider>
          <PageRoutes />
          <Where />
          {ELSEWHERE.map((to) => (
            <GoTo key={to} path={to} />
          ))}
          <PendingWritesIndicator />
          <RefPreviewHost surface="reference-hover-card" />
        </KeymapProvider>
      </DocumentRuntime.Provider>,
      { path, client }
    )
  );
  return { client, editors, patches, reads };
}

/** The priorities, with rocq-lean's description `markdown`, which the server reads as `read`
 *  (its `description_tree`), taking it whole or not (`exact`). */
function withDescription(markdown: string, read: string, exact = true): Priorities {
  return {
    ...BODY,
    priorities: (BODY.priorities ?? []).map((row) =>
      row.id === "rocq-lean"
        ? {
            ...row,
            description: markdown,
            description_tree: displayTree(read),
            description_tree_exact: exact,
          }
        : row
    ),
  };
}

/** A description with a reference to an issue and a link to another site. */
const READ_LINKS = "See [the design](dispatch://CORE-1) and [the site](https://example.com/page).";

/** Upstream's line under a description the server cannot read as markdown. */
const NOT_MARKDOWN =
  "Dispatch cannot read this description as markdown, so it cannot be edited on this page.";

/** The priorities as another person's change of rocq-lean's title to `Theirs` leaves them. */
const THEIRS: Priorities = {
  ...BODY,
  priorities: (BODY.priorities ?? []).map((row) =>
    row.id === "rocq-lean" ? { ...row, title: "Theirs" } : row
  ),
};

/** Dispatch's refusal of a change made over a text another person changed since. */
const changedMeanwhile = () =>
  json({ code: "PRIORITY_CHANGED", error: "Another person changed this text." }, 409);

/** The writer opens the title, writes `, mine` at its end, and leaves it. */
async function retitle(user: ReturnType<typeof userEvent.setup>, more = ", mine") {
  await user.click(await screen.findByRole("heading", { level: 1, name: LONG_TITLE }));
  await user.type(screen.getByRole("textbox", { name: "Title" }), more);
  await user.tab();
}

/** The shell's line of pending changes, once it is drawn. */
const line = () => screen.findByTestId("pending-writes");

const page = () => screen.findByTestId("priority-page");
const header = () => screen.getByTestId("priority-header");
const headings = () => screen.getAllByRole("heading", { level: 1 });
const backLink = async () => within(await page()).getByRole("link", { name: "Priorities" });

describe("the priority's header", () => {
  test("PRP-1 the breadcrumb's Priorities leads back to the list over the page", async () => {
    draw();
    await screen.findByRole("heading", { level: 1, name: LONG_TITLE });
    expect((await backLink()).getAttribute("href")).toBe("/priorities");
  });

  test("PRP-1 the breadcrumb's Priorities leads back over a failed read and an unknown id", async () => {
    draw("/priorities/rocq-lean", { priorities: readFailed });
    await screen.findByText("Could not load the priority.");
    expect((await backLink()).getAttribute("href")).toBe("/priorities");
    for (const view of mounted.splice(0)) view.unmount();
    draw("/priorities/not-written");
    await screen.findByText("No priority of that id is written.");
    expect((await backLink()).getAttribute("href")).toBe("/priorities");
  });

  test("PRP-2 a writer's title is the page's one h1, whole, named by the title alone", async () => {
    draw();
    const title = await screen.findByRole("heading", { level: 1, name: LONG_TITLE });
    expect(headings()).toEqual([title]);
    expect(title.textContent).toBe(LONG_TITLE);
    expect(title.className.split(" ")).not.toContain("truncate");
  });

  test("PRP-2 a writer's title stands in the slot the repaint sets in a record title's type", async () => {
    draw();
    const title = await screen.findByRole("heading", { level: 1, name: LONG_TITLE });
    expect(title.closest("[data-slot=priority-title]")).not.toBeNull();
  });

  test("PRP-2 a reader's title is the page's one h1, whole, named by the title alone", async () => {
    draw("/priorities/rocq-lean", { writer: false });
    const title = await screen.findByRole("heading", { level: 1, name: LONG_TITLE });
    expect(headings()).toEqual([title]);
    expect(title.className.split(" ")).not.toContain("truncate");
  });

  test("PRP-3 the header shows no place in the order and no counts", async () => {
    draw();
    await screen.findByRole("heading", { level: 1, name: LONG_TITLE });
    const text = header().textContent ?? "";
    expect(text).not.toContain("#2");
    for (const count of ["Active", "Triage", "Backlog", "11", "9"])
      expect(text).not.toContain(count);
  });

  test("PRP-4 the page has no tab strip, no version control and no delete", async () => {
    draw();
    await screen.findByRole("heading", { level: 1, name: LONG_TITLE });
    expect(screen.queryAllByRole("tab")).toEqual([]);
    expect(screen.queryAllByRole("tablist")).toEqual([]);
    expect(screen.queryByRole("button", { name: /version/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /delete/i })).toBeNull();
  });

  test("PRP-75 the document's title names the priority", async () => {
    draw();
    await screen.findByRole("heading", { level: 1, name: LONG_TITLE });
    expect(document.title).toBe(`${LONG_TITLE} · Dispatch`);
  });

  test("PRP-76 a reader who may not write reads the title, which no click, focus or key opens", async () => {
    const user = userEvent.setup();
    draw("/priorities/rocq-lean", { writer: false });
    const title = await screen.findByRole("heading", { level: 1, name: LONG_TITLE });
    expect(title.closest("[data-slot=record-title]")).not.toBeNull();
    expect(title.tabIndex).toBe(-1);
    await user.click(title);
    await user.keyboard("{Enter}");
    expect(screen.queryByRole("textbox", { name: "Title" })).toBeNull();
  });

  test("PRP-77 a reader who may not write reads the owner as a property, or No owner", async () => {
    draw("/priorities/rocq-lean", { writer: false });
    await screen.findByRole("heading", { level: 1, name: LONG_TITLE });
    const owner = within(header()).getByRole("term");
    expect(owner.textContent).toBe("Owner");
    expect(owner.nextElementSibling?.textContent).toBe("BET and LINUX controllers");
    expect(within(header()).queryByRole("button")).toBeNull();
    for (const view of mounted.splice(0)) view.unmount();
    draw("/priorities/runbook", { writer: false });
    await screen.findByRole("heading", { level: 1, name: "The fleet has a runbook" });
    expect(within(header()).getByRole("definition").textContent).toBe("No owner");
  });
});

describe("the priority's writes", () => {
  test("PRP-51 a person who may write gets the fields and the editor; anyone else reads", async () => {
    const writer = draw();
    await writer.editors.named("Description");
    expect(
      within(header()).getByRole("button", { name: "Owner BET and LINUX controllers" })
    ).toBeDefined();
    await userEvent.setup().click(screen.getByRole("heading", { level: 1, name: LONG_TITLE }));
    expect(screen.getByRole("textbox", { name: "Title" })).toBeDefined();
    for (const view of mounted.splice(0)) view.unmount();
    const reader = draw("/priorities/rocq-lean", { writer: false });
    await screen.findByText("Speedruns run again.");
    expect(within(header()).queryByRole("button")).toBeNull();
    expect(screen.queryAllByRole("textbox")).toEqual([]);
    expect(reader.editors.handles).toHaveLength(0);
  });

  test("PRP-52 a change made while an earlier one to the priority is out waits for it", async () => {
    const user = userEvent.setup();
    const first = Promise.withResolvers<Response>();
    let answered = 0;
    const { patches } = draw("/priorities/rocq-lean", {
      patch: (id) => (answered++ === 0 ? first.promise : json(priority(id))),
    });
    await user.click(
      await screen.findByRole("button", { name: "Owner BET and LINUX controllers" })
    );
    const owner = screen.getByRole("combobox", { name: "Owner" });
    await user.clear(owner);
    await user.type(owner, "LINUX controller");
    await user.tab();
    await waitFor(() => patches.length === 1);
    await retitle(user, " again");
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(patches).toHaveLength(1);
    first.resolve(json(priority("rocq-lean")));
    await waitFor(() => patches.length === 2);
    expect(patches.map((one) => one.body)).toEqual([
      { owner: "LINUX controller" },
      { title: `${LONG_TITLE} again`, expected: { title: LONG_TITLE } },
    ]);
  });

  test("PRP-53 the title's and the description's writes name the text each replaces", async () => {
    const user = userEvent.setup();
    const { editors, patches } = draw();
    await retitle(user);
    await waitFor(() => patches.length === 1);
    const { handle } = await editors.named("Description");
    handle.view.focus();
    writeAtEnd(handle, " Nightly.");
    await user.tab();
    await waitFor(() => patches.length === 2);
    expect(patches).toEqual([
      { id: "rocq-lean", body: { title: `${LONG_TITLE}, mine`, expected: { title: LONG_TITLE } } },
      {
        id: "rocq-lean",
        body: {
          description: "Speedruns run again. Nightly.\n",
          expected: { description: "Speedruns run again." },
        },
      },
    ]);
  });

  test("PRP-54 PRP-64 a write that failed is named on the line with Retry, kept and not sent again", async () => {
    const user = userEvent.setup();
    const { patches } = draw("/priorities/rocq-lean", {
      patch: () => json({ error: "busy" }, 422),
    });
    await retitle(user);
    const shown = await line();
    await waitFor(() => within(shown).queryByRole("button", { name: "Retry" }) !== null);
    expect(shown.textContent).toContain(
      `Not saved: Rename the priority “${LONG_TITLE}” to “${LONG_TITLE}, mine”`
    );
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(patches).toHaveLength(1);
  });

  test("PRP-64 Retry on the line sends the failed write again, and once it lands the line goes", async () => {
    const user = userEvent.setup();
    let answered = 0;
    const { patches } = draw("/priorities/rocq-lean", {
      patch: (id) => (answered++ === 0 ? json({ error: "busy" }, 422) : json(priority(id))),
    });
    await retitle(user);
    const shown = await line();
    await waitFor(() => within(shown).queryByRole("button", { name: "Retry" }) !== null);
    await user.click(within(shown).getByRole("button", { name: "Retry" }));
    await waitFor(() => patches.length === 2);
    expect(patches[1]).toEqual(patches[0]);
    await waitFor(() => screen.queryByTestId("pending-writes") === null);
  });

  test("PRP-64 a newer write made on a stopped one's text lets it go once it lands: its Retry sends nothing", async () => {
    const stopped = { title: `${LONG_TITLE}, mine`, expected: { title: LONG_TITLE } };
    const { client, patches } = draw("/priorities/rocq-lean", {
      // The first write is never answered, however often it is tried, so it goes late and the
      // reader stops it.
      patch: (id, body) =>
        Bun.deepEquals(body, stopped) ? new Promise<Response>(() => undefined) : json(priority(id)),
    });
    const heading = await screen.findByRole("heading", { level: 1, name: LONG_TITLE });
    jest.useFakeTimers();
    try {
      const user = userOnFakeClock();
      await user.click(heading);
      await user.type(screen.getByRole("textbox", { name: "Title" }), ", mine");
      await user.tab();
      await tick(0);
      await stopTheLateWrite(client);
      await user.click(screen.getByRole("heading", { level: 1 }));
      await user.type(screen.getByRole("textbox", { name: "Title" }), ", again");
      await user.tab();
      await tick(1_000);
      const landed = { title: `${LONG_TITLE}, mine, again`, expected: { title: LONG_TITLE } };
      expect(patches.at(-1)?.body).toEqual(landed);
      const sent = patches.length;
      await user.click(
        within(screen.getByTestId("pending-writes")).getByRole("button", { name: "Retry" })
      );
      await tick(1_000);
      expect(screen.queryByTestId("pending-writes")).toBeNull();
      expect(patches).toHaveLength(sent);
    } finally {
      realClock();
    }
  });

  test("PRP-60 a write refused as stale offers the reader's text beside the field once the page reads again, with nothing on the line", async () => {
    const user = userEvent.setup();
    let body = BODY;
    const { patches, reads } = draw("/priorities/rocq-lean", {
      priorities: () => json(body),
      patch: () => {
        body = THEIRS;
        return changedMeanwhile();
      },
    });
    await screen.findByRole("heading", { level: 1, name: LONG_TITLE });
    const before = reads.asked.length;
    await retitle(user);
    const notice = await screen.findByRole("alert", { name: "Title, changed by another person" });
    expect(reads.asked.length).toBeGreaterThan(before);
    expect(within(notice).getByText(`${LONG_TITLE}, mine`)).toBeDefined();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Theirs");
    expect(within(notice).queryByRole("button", { name: "Retry" })).toBeNull();
    expect(screen.queryByTestId("pending-writes")).toBeNull();
    expect(patches).toHaveLength(1);
  });

  test("PRP-61 a refused text goes to the line on leaving, and coming back offers it again", async () => {
    const user = userEvent.setup();
    let body = BODY;
    draw("/priorities/rocq-lean", {
      priorities: () => json(body),
      patch: () => {
        body = THEIRS;
        return changedMeanwhile();
      },
    });
    await retitle(user);
    await screen.findByRole("alert", { name: "Title, changed by another person" });
    await user.click(screen.getByRole("button", { name: "Go to /priorities/legion-first" }));
    await screen.findByRole("heading", { level: 1, name: "Legion works reliably first" });
    const shown = await line();
    expect(within(shown).getByRole("note", { name: "Your text:" }).textContent).toBe(
      `${LONG_TITLE}, mine`
    );
    expect(within(shown).queryByRole("button", { name: "Retry" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Go to /priorities/rocq-lean" }));
    const notice = await screen.findByRole("alert", { name: "Title, changed by another person" });
    expect(within(notice).getByText(`${LONG_TITLE}, mine`)).toBeDefined();
    await waitFor(() => screen.queryByTestId("pending-writes") === null);
  });

  test("PRP-62 a page that shows no priority leaves a refused text on the line", async () => {
    const user = userEvent.setup();
    let body = BODY;
    draw("/priorities/rocq-lean", {
      priorities: () => json(body),
      patch: () => {
        body = THEIRS;
        return changedMeanwhile();
      },
    });
    await retitle(user);
    await screen.findByRole("alert", { name: "Title, changed by another person" });
    await user.click(screen.getByRole("button", { name: "Go to /priorities/not-written" }));
    await screen.findByText("No priority of that id is written.");
    const shown = await line();
    expect(within(shown).getByRole("note", { name: "Your text:" }).textContent).toBe(
      `${LONG_TITLE}, mine`
    );
  });
});

describe("the priority's kept description", () => {
  test("PRP-31 a description another person's change refused stays drawn with its notice while the toggle is closed", async () => {
    const user = userEvent.setup();
    let body = BODY;
    const { editors } = draw("/priorities/rocq-lean", {
      priorities: () => json(body),
      patch: () => {
        body = withDescription("Theirs.", "Theirs.");
        return changedMeanwhile();
      },
    });
    const { handle } = await editors.named("Description");
    handle.view.focus();
    writeAtEnd(handle, " Mine.");
    await user.tab();
    const notice = () =>
      screen.queryByRole("alert", { name: "Description, changed by another person" });
    await waitFor(() => notice() !== null);
    await user.click(screen.getByRole("button", { name: "Description" }));
    expect(
      screen.getByRole("button", { name: "Description, closed" }).getAttribute("aria-expanded")
    ).toBe("false");
    expect(within(notice() ?? document.body).getByText(/Mine\./)).toBeDefined();
    expect(screen.getByRole("textbox", { name: "Description" })).toBeDefined();
  });
});

describe("the priority's states", () => {
  test("PRP-65 the page says it is loading the priority while the read is out", async () => {
    draw("/priorities/rocq-lean", { priorities: () => undefined });
    expect(await screen.findByRole("status", { name: "Loading the priority" })).toBeDefined();
  });

  test("PRP-66 a failed read says so, and Retry reads again", async () => {
    const user = userEvent.setup();
    let fails = true;
    const { reads } = draw("/priorities/rocq-lean", {
      priorities: () => (fails ? readFailed() : json(BODY)),
    });
    await screen.findByText("Could not load the priority.");
    const asked = reads.asked.length;
    fails = false;
    await user.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByRole("heading", { level: 1, name: LONG_TITLE });
    expect(reads.asked.length).toBeGreaterThan(asked);
  });

  test("PRP-66 a read refused for good says why, with no Retry", async () => {
    draw("/priorities/rocq-lean", {
      priorities: () => json({ code: "FORBIDDEN", error: "forbidden" }, 403),
    });
    await screen.findByText("Could not load the priority.");
    expect(screen.getByText("You may not see it.")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  });

  test("PRP-67 an id no priority carries says so, with the way back", async () => {
    draw("/priorities/not-written");
    expect(await screen.findByText("No priority of that id is written.")).toBeDefined();
    expect(screen.queryByRole("heading", { level: 1, name: LONG_TITLE })).toBeNull();
    expect((await backLink()).getAttribute("href")).toBe("/priorities");
  });

  test("PRP-68 going to another priority's page draws it afresh, its title closed", async () => {
    const user = userEvent.setup();
    draw();
    await user.click(await screen.findByRole("heading", { level: 1, name: LONG_TITLE }));
    await user.type(screen.getByRole("textbox", { name: "Title" }), " soon");
    await user.click(screen.getByRole("button", { name: "Go to /priorities/legion-first" }));
    await waitFor(() => where.path === "/priorities/legion-first");
    const title = await screen.findByRole("heading", {
      level: 1,
      name: "Legion works reliably first",
    });
    expect(title.textContent).toBe("Legion works reliably first");
    expect(screen.queryByRole("textbox", { name: "Title" })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("the priority's keys and regions", () => {
  test("PRP-69 j, k, x and Enter act on the work rows", async () => {
    const user = userEvent.setup();
    draw("/priorities/rocq-lean", {
      issues: [issue("CORE-1", ["rocq-lean"]), issue("CORE-4", ["rocq-lean"])],
    });
    const work = await screen.findByRole("region", { name: "Work advancing this priority" });
    const first = await within(work).findByRole(
      "row",
      { name: "CORE-1 Work CORE-1" },
      { timeout: 3000 }
    );
    await within(work).findByRole("row", { name: "CORE-4 Work CORE-4" });
    const focused = () => document.activeElement?.getAttribute("data-issue-row");
    first.focus();
    await user.keyboard("j");
    expect(focused()).toBe("CORE-4");
    await user.keyboard("k");
    expect(focused()).toBe("CORE-1");
    await user.keyboard("x");
    await waitFor(() =>
      within(work).getByRole("checkbox", { name: "Select CORE-1" }).matches(":checked")
    );
    await user.keyboard("{Enter}");
    await waitFor(() => where.path === "/issues/CORE-1");
  });

  test("PRP-70 the work is a region named for the priority's work", async () => {
    draw();
    const work = await screen.findByRole("region", { name: "Work advancing this priority" });
    expect(work.closest("[data-testid=priority-page]")).not.toBeNull();
  });

  test("PRP-71 the description is a section named Description", async () => {
    draw();
    const description = await screen.findByRole("region", { name: "Description" });
    expect(description.tagName).toBe("SECTION");
  });

  test("PRP-20 a reader's description is drawn from the server's reading of it, in no editor", async () => {
    const { editors } = draw("/priorities/rocq-lean", {
      writer: false,
      priorities: () => json(withDescription("Speedruns run again.", "Trees *grow* apart.")),
    });
    const description = await screen.findByRole("region", { name: "Description" });
    const grown = await within(description).findByText("grow");
    expect(grown.tagName).toBe("EM");
    expect(grown.closest(".legion-markdown[data-size='reading']")).not.toBeNull();
    expect(description.textContent).not.toContain("Speedruns");
    expect(within(description).queryByRole("textbox")).toBeNull();
    expect(editors.handles).toHaveLength(0);
  });

  test("PRP-21 an empty description says none is written to a reader, with nothing under it", async () => {
    const { editors } = draw("/priorities/runbook", { writer: false });
    const description = await screen.findByRole("region", { name: "Description" });
    expect(within(description).getByText("No description is written.")).toBeDefined();
    expect(description.textContent).not.toContain("Write one below.");
    expect(description.querySelector(".legion-markdown")).toBeNull();
    expect(editors.handles).toHaveLength(0);
  });

  test("PRP-21 an empty description is, for a writer, the prompt above the empty editor", async () => {
    const { editors } = draw("/priorities/runbook");
    const { box } = await editors.named("Description");
    const description = screen.getByRole("region", { name: "Description" });
    expect(
      within(description).getByText("No description is written. Write one below.")
    ).toBeDefined();
    expect(box.textContent).toBe("");
  });

  test("PRP-18 a reader reads the description as rendered markdown", async () => {
    const markdown = "## The plan\n\n- Measure again\n- Publish";
    draw("/priorities/rocq-lean", {
      writer: false,
      priorities: () => json(withDescription(markdown, markdown)),
    });
    const description = await screen.findByRole("region", { name: "Description" });
    expect(
      (await within(description).findByRole("heading", { level: 2, name: "The plan" })).tagName
    ).toBe("H2");
    expect(
      within(description)
        .getAllByRole("listitem")
        .map((item) => item.textContent)
    ).toEqual(["Measure again", "Publish"]);
  });

  test("PRP-19 a reader's dispatch references and issue keys are links", async () => {
    const markdown = "See [the design](dispatch://CORE-1/spec) and CORE-2.";
    draw("/priorities/rocq-lean", {
      writer: false,
      priorities: () => json(withDescription(markdown, markdown)),
    });
    answerReads(["/api/v1/projects"], () => json([{ key: "CORE", name: "Core" }]));
    answerReads(["/api/v1/issues/:key/summary"], () => json(issue("CORE-2", [])));
    const description = await screen.findByRole("region", { name: "Description" });
    await waitFor(
      () => description.querySelector('[data-dispatch-ref="dispatch://CORE-1/spec"]') !== null
    );
    await waitFor(() => within(description).queryByRole("link", { name: /^CORE-2/ }) !== null);
  });

  test("PRP-22 the description is under a toggle, open at first, that closes it", async () => {
    const user = userEvent.setup();
    draw("/priorities/rocq-lean", { writer: false });
    const description = await screen.findByRole("region", { name: "Description" });
    await within(description).findByText("Speedruns run again.");
    const toggle = within(description).getByRole("button", { name: "Description" });
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    await user.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.getAttribute("aria-label")).toBe("Description, closed");
    expect(within(description).queryByText("Speedruns run again.")).toBeNull();
    await user.click(toggle);
    expect(await within(description).findByText("Speedruns run again.")).toBeDefined();
  });

  test("PRP-26 a reader reads the description in the read view, in no editor, its links live", async () => {
    const markdown = READ_LINKS;
    draw("/priorities/rocq-lean", {
      writer: false,
      priorities: () => json(withDescription(markdown, markdown)),
    });
    const description = await screen.findByRole("region", { name: "Description" });
    const site = await within(description).findByRole("link", { name: "the site" });
    expect(site.getAttribute("href")).toBe("https://example.com/page");
    expect(within(description).getByRole("link", { name: "the design" }).getAttribute("href")).toBe(
      "/issues/CORE-1"
    );
    expect(description.querySelector("[contenteditable]")).toBeNull();
  });

  test("PRP-26 a reader's reference opens its hover card", async () => {
    draw("/priorities/rocq-lean", {
      writer: false,
      priorities: () => json(withDescription(READ_LINKS, READ_LINKS)),
    });
    const description = await screen.findByRole("region", { name: "Description" });
    const design = await within(description).findByRole("link", { name: "the design" });
    expect(design.getAttribute("data-dispatch-ref")).toBe("dispatch://CORE-1");
    act(() => design.focus());
    const card = await screen.findByRole("tooltip");
    expect(design.getAttribute("aria-describedby")).toBe(card.id);
  });

  test("PRP-26 a reader selects the description's words to copy them", async () => {
    draw("/priorities/rocq-lean", {
      writer: false,
      priorities: () => json(withDescription(READ_LINKS, READ_LINKS)),
    });
    const description = await screen.findByRole("region", { name: "Description" });
    await within(description).findByRole("link", { name: "the site" });
    const body = description.querySelector(".legion-markdown");
    if (body === null) throw new Error("no read view drawn");
    // The unit DOM computes no `user-select`, so the class that sets it stands in for it.
    expect(body.closest(".select-none")).toBeNull();
    const selection = window.getSelection();
    selection?.selectAllChildren(body);
    expect(selection?.toString()).toBe("See the design and the site.");
  });

  test("PRP-28 a description the server cannot read as markdown is drawn from its reading, with a line that says so", async () => {
    const answer = () => json(withDescription("Raw <b>text", "Read *apart*.", false));
    const { editors } = draw("/priorities/rocq-lean", { writer: false, priorities: answer });
    const description = await screen.findByRole("region", { name: "Description" });
    expect((await within(description).findByText("apart")).tagName).toBe("EM");
    expect(within(description).getByText(NOT_MARKDOWN)).toBeDefined();
    expect(editors.handles).toHaveLength(0);
    for (const view of mounted.splice(0)) view.unmount();
    const writer = draw("/priorities/rocq-lean", { priorities: answer });
    const { box } = await writer.editors.named("Description");
    expect(box.getAttribute("aria-readonly")).toBe("true");
    expect(screen.getByText(NOT_MARKDOWN)).toBeDefined();
  });

  test("a writer's description editor draws its text in the read view's type", async () => {
    const { editors } = draw();
    const { box } = await editors.named("Description");
    expect(box.closest(".legion-markdown[data-size='reading']")).not.toBeNull();
  });
});
