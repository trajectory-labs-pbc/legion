import { afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http } from "msw";
import { useLocation, useNavigate } from "react-router-dom";

import { sessionKey } from "@/data/session";
import { PageRoutes } from "@/navigation/route-tree";
import type { IssueSummary, Priorities, PriorityRow } from "@/upstream/contract";
import { KeymapProvider } from "@/upstream/shell";
import { renderApp } from "../../../tests/app";
import { answerReads, holdReads, json, readFailed, waitFor } from "../../../tests/network";
import {
  answerRequests,
  DocumentRuntime,
  recordedEditors,
  warmMarkdownRenderer,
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

/**
 * The app's routes at `path`, with the priorities `priorities` answers, the open work `issues`
 * holds, as a person (`writer`) or as a token, which may not write. Each change of a priority is
 * recorded.
 */
function draw(
  path = "/priorities/rocq-lean",
  {
    priorities = () => json(BODY),
    issues = [],
    writer = true,
  }: { priorities?: Answer; issues?: IssueSummary[]; writer?: boolean } = {}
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
      patches.push({ id: String(params.id), body: await request.json() });
      return json(priority(String(params.id)));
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
          <GoTo path="/priorities/legion-first" />
        </KeymapProvider>
      </DocumentRuntime.Provider>,
      { path, client }
    )
  );
  return { editors, patches, reads };
}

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

  test("a writer's description editor draws its text in the read view's type", async () => {
    const { editors } = draw();
    const { box } = await editors.named("Description");
    expect(box.closest(".legion-markdown[data-size='reading']")).not.toBeNull();
  });
});
