import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router-dom";

import { PageRoutes } from "@/navigation/route-tree";
import type { InboxRow, IssueSummary } from "@/upstream/contract";
import { KeymapProvider } from "@/upstream/shell";
import { renderApp } from "../../../tests/app";
import { answerReads, json, readFailed, waitFor } from "../../../tests/network";
import { issueAsk } from "../../../tests/upstream";
import { setWidth } from "../../../tests/viewport";
import { reader, signedInClient } from "../../../tests/writes";

const issue = (key: string, status: string, title: string): IssueSummary => ({
  advances: null,
  advances_revision: 0,
  assignee: null,
  blocked_by: null,
  claim: null,
  closed_at: null,
  components: { ids: null, inherited_from: null, mode: "none", reason: null, unknown: null },
  created_at: "2026-11-01T10:00:00Z",
  created_by: null,
  key,
  labels: null,
  last_seq: 1,
  open_asks: 0,
  parent: null,
  primary_artifact_id: `${key}-spec`,
  priority: null,
  progress: { children: null, tasks: null },
  rank: key,
  repo: null,
  resolved_repo: null,
  route: null,
  route_holder: null,
  route_status: null,
  route_status_reason: null,
  status,
  title,
  updated_at: "2026-11-02T10:00:00Z",
});
const ISSUES = [issue("CORE-1", "triage", "Sort the backlog"), issue("CORE-2", "done", "Ship it")];
const PROJECTS = [{ key: "CORE", name: "Core" }];
const SOURCE = { branch: "main", project: "CORE", repo: "acme/core" };

/** An open question on one of the project's issues, which waits on whoever holds the issue. */
const askOf = (id: string, assignee: string): InboxRow =>
  issueAsk({ id, issue: { assignee, key: "CORE-1", title: "Sort the backlog" } });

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

/** A read's answer, or `undefined` to keep it pending. */
type Answer = () => Response | undefined;

/** Draws the app's routes at `path`, with each read the project page makes answered. */
function draw(
  path: string,
  {
    projects = () => json(PROJECTS),
    sources = () => json([]),
    inbox = () => json([]),
    signedIn = true,
  }: { projects?: Answer; sources?: Answer; inbox?: Answer; signedIn?: boolean } = {}
) {
  answerReads(["/api/v1/projects"], projects);
  const sourceReads = answerReads(["/api/v1/projects/CORE/architecture-sources"], sources);
  const inboxReads = answerReads(["/api/v1/inbox"], inbox);
  answerReads(["/api/v1/issues"], () => json(ISSUES));
  answerReads(["/api/v1/me/state"], () => json({}));
  answerReads(["/api/v1/agents"], () => json([]));
  answerReads(["/api/v1/projects/CORE/artifacts"], () => json([]));
  answerReads(["/api/v1/projects/CORE/labels"], () => json([]));
  // The Architecture pane's own tree is not under test here; it never answers.
  const architectureReads = answerReads(["/api/v1/projects/CORE/architecture"], () => undefined);
  if (!signedIn) answerReads(["/auth/whoami"], () => undefined);
  const client = signedIn ? signedInClient() : undefined;
  mounted.push(
    renderApp(
      <KeymapProvider>
        <PageRoutes />
        <Where />
      </KeymapProvider>,
      { path, client }
    )
  );
  return { sourceReads, inboxReads, architectureReads };
}

const tabsOf = () =>
  within(screen.getByRole("navigation", { name: "Core views" }))
    .getAllByRole("link")
    .map((tab) => tab.textContent);

describe("the project's address", () => {
  test("PRJ-1 the bare path opens on Architecture when the project has a source, by one read of its sources", async () => {
    const { architectureReads, sourceReads } = draw("/projects/CORE", {
      sources: () => json([SOURCE]),
    });
    await waitFor(() => where.path === "/projects/CORE/architecture");
    const tab = await screen.findByRole("link", { name: "Architecture" });
    expect(tab.getAttribute("aria-current")).toBe("page");
    expect(sourceReads.asked).toHaveLength(1);
    // The Architecture pane's chunk has arrived and the pane asks for its tree, so the lazy
    // region resolves inside this test and not as the next one starts.
    await waitFor(() => architectureReads.asked.length > 0);
  });

  test("PRJ-2 with no source the bare path is replaced by Issues, its filters carried over", async () => {
    draw("/projects/CORE?label=bug&q=ship");
    await waitFor(() => where.path === "/projects/CORE/issues?label=bug&q=ship");
  });

  test("PRJ-3 a failed source read says so with Retry, never opens Issues, and keeps the Architecture tab", async () => {
    draw("/projects/CORE", { sources: readFailed });
    await screen.findByText("Could not load this project's architecture sources.");
    expect(screen.getByRole("button", { name: "Retry" })).toBeDefined();
    expect(where.path).toBe("/projects/CORE");
    for (const view of mounted.splice(0)) view.unmount();

    draw("/projects/CORE/issues", { sources: readFailed });
    await screen.findByText("Sort the backlog");
    await waitFor(() => screen.queryByRole("link", { name: "Architecture" }) !== null);
    expect(tabsOf()).toEqual(["Architecture", "Issues", "Documents"]);
  });

  test("PRJ-4 while the source read is pending, Architecture draws the header and no architecture", async () => {
    const { architectureReads } = draw("/projects/CORE/architecture", { sources: () => undefined });
    await screen.findByRole("heading", { name: "Core" });
    expect(document.querySelector("[data-slot=project-architecture]")).toBeNull();
    expect(architectureReads.asked).toEqual([]);
  });

  test("PRJ-5 a direct link to Architecture on a project with no source is not found", async () => {
    draw("/projects/CORE/architecture");
    await screen.findByRole("heading", { name: "Page not found" });
  });
});

describe("the project's states", () => {
  test("PRJ-6 an unknown project is not found", async () => {
    draw("/projects/NOPE/issues");
    await screen.findByRole("heading", { name: "Page not found" });
    expect(document.title).toBe("Not found · Dispatch");
  });

  test("PRJ-7 while the projects load, the header names the key over still rows", async () => {
    draw("/projects/CORE/issues", { projects: () => undefined });
    await screen.findByRole("heading", { name: "CORE" });
    expect(screen.queryByRole("link", { name: "Issues" })).toBeNull();
  });

  test("PRJ-8 a failed project read says so, with Retry", async () => {
    draw("/projects/CORE/issues", { projects: readFailed });
    await screen.findByText("Could not load this project.");
    expect(screen.getByRole("button", { name: "Retry" })).toBeDefined();
  });
});

describe("the project's header", () => {
  test("PRJ-10 the document title is the key, the name and Dispatch", async () => {
    draw("/projects/CORE/issues");
    await screen.findByRole("heading", { name: "Core" });
    expect(document.title).toBe("CORE · Core · Dispatch");
  });

  test("PRJ-11 the title is the name, and it truncates first when the row is too narrow", async () => {
    draw("/projects/CORE/issues");
    const title = await screen.findByRole("heading", { name: "Core" });
    expect(title.className.split(" ")).toContain("truncate");
    expect(screen.getByRole("region", { name: "Core" })).toBeDefined();
  });

  test("PRJ-12 the key chip beside the name links to the Issues tab", async () => {
    draw("/projects/CORE/documents");
    const chip = await screen.findByRole("link", { name: "CORE" });
    expect(chip.getAttribute("href")).toBe("/projects/CORE/issues");
  });

  test("PRJ-13 Blocked on you counts the reader's own questions on this project, links to the Inbox, and hides at zero", async () => {
    const mine = [askOf("ask-1", reader.login), askOf("ask-2", reader.login)];
    const { inboxReads } = draw("/projects/CORE/issues", {
      inbox: () => json([...mine, askOf("ask-3", "bob")]),
    });
    const pill = await screen.findByRole("link", { name: "Blocked on you · 2" });
    expect(pill.getAttribute("href")).toBe("/");
    expect(inboxReads.asked.some((url) => url.includes("project=CORE"))).toBe(true);
    for (const view of mounted.splice(0)) view.unmount();

    draw("/projects/CORE/issues", { inbox: () => json([askOf("ask-3", "bob")]) });
    await screen.findByText("Sort the backlog");
    expect(screen.queryByRole("link", { name: /Blocked on you/ })).toBeNull();
  });

  test("PRJ-14 below 768 px the tabs stand in a strip under the header and the controls are glyphs", async () => {
    setWidth(390);
    draw("/projects/CORE/issues", { inbox: () => json([askOf("ask-1", reader.login)]) });
    await screen.findByRole("link", { name: "Blocked on you · 1" });
    const strip = document.querySelector("[data-slot=view-tabs]");
    expect(strip?.textContent).toContain("Issues");
    const list = screen.getByRole("button", { name: "List" });
    expect(list.querySelector(".sr-only")?.textContent).toBe("List");
  });
});

describe("the project's tabs", () => {
  test("PRJ-15 Architecture is the first tab while the project has a source, and absent without one", async () => {
    draw("/projects/CORE/issues", { sources: () => json([SOURCE]) });
    await waitFor(() => screen.queryByRole("link", { name: "Architecture" }) !== null);
    expect(tabsOf()).toEqual(["Architecture", "Issues", "Documents"]);
    for (const view of mounted.splice(0)) view.unmount();

    draw("/projects/CORE/issues");
    await screen.findByText("Sort the backlog");
    expect(tabsOf()).toEqual(["Issues", "Documents"]);
  });

  test("PRJ-16 the tab of the view that shows is the current page", async () => {
    draw("/projects/CORE/documents");
    const tab = await screen.findByRole("link", { name: "Documents" });
    expect(tab.getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Issues" }).getAttribute("aria-current")).toBeNull();
  });

  test("PRJ-17 each tab links to its own address", async () => {
    draw("/projects/CORE/issues", { sources: () => json([SOURCE]) });
    await waitFor(() => screen.queryByRole("link", { name: "Architecture" }) !== null);
    const hrefs = ["Architecture", "Issues", "Documents"].map((name) =>
      screen.getByRole("link", { name }).getAttribute("href")
    );
    expect(hrefs).toEqual([
      "/projects/CORE/architecture",
      "/projects/CORE/issues",
      "/projects/CORE/documents",
    ]);
  });

  test("PRJ-18 every tab draws the one header: the name, the key chip and the progress", async () => {
    for (const tab of ["issues", "documents"]) {
      draw(`/projects/CORE/${tab}`);
      await screen.findByText("1 of 2 done");
      expect(screen.getByRole("heading", { name: "Core" })).toBeDefined();
      expect(screen.getByRole("link", { name: "CORE" })).toBeDefined();
      for (const view of mounted.splice(0)) view.unmount();
    }
  });
});

describe("the project's issues", () => {
  test("PRJ-19 Issues opens on upstream's Issues table", async () => {
    draw("/projects/CORE/issues");
    await screen.findByText("Sort the backlog");
    expect(
      document.querySelector("[data-slot=project-issues] [data-upstream-view]")
    ).not.toBeNull();
    expect(screen.queryByRole("region", { name: "Project board" })).toBeNull();
  });

  test('PRJ-20 List and Board are a pair of pressed buttons in an "Issue view" group, on Issues only', async () => {
    draw("/projects/CORE/issues");
    const group = await screen.findByRole("group", { name: "Issue view" });
    const pressed = within(group)
      .getAllByRole("button")
      .map((button) => `${button.textContent} ${button.getAttribute("aria-pressed")}`);
    expect(pressed).toEqual(["List true", "Board false"]);
    await userEvent.click(within(group).getByRole("button", { name: "Board" }));
    await screen.findByRole("region", { name: "Project board" });
    for (const view of mounted.splice(0)) view.unmount();

    draw("/projects/CORE/documents");
    await screen.findByText("1 of 2 done");
    expect(screen.queryByRole("group", { name: "Issue view" })).toBeNull();
  });

  test("PRJ-21 v toggles List and Board on Issues, and does nothing in a text field or on another tab", async () => {
    draw("/projects/CORE/issues");
    await screen.findByText("Sort the backlog");
    await userEvent.keyboard("v");
    await screen.findByRole("region", { name: "Project board" });
    await userEvent.keyboard("v");
    await screen.findByText("Sort the backlog");
    await waitFor(() => screen.queryByRole("region", { name: "Project board" }) === null);

    await userEvent.click(screen.getByRole("searchbox"));
    await userEvent.keyboard("v");
    expect(screen.queryByRole("region", { name: "Project board" })).toBeNull();
    for (const view of mounted.splice(0)) view.unmount();

    draw("/projects/CORE/documents");
    await screen.findByText("1 of 2 done");
    const kept = window.localStorage.getItem("dispatch.project.issue-view:reader");
    await userEvent.keyboard("v");
    expect(window.localStorage.getItem("dispatch.project.issue-view:reader")).toBe(kept);
  });

  test("PRJ-22 the view is kept for the signed-in person, and for nobody while who is signed in is unknown", async () => {
    draw("/projects/CORE/issues");
    await userEvent.click(await screen.findByRole("button", { name: "Board" }));
    expect(window.localStorage.getItem("dispatch.project.issue-view:reader")).toBe("board");
    for (const view of mounted.splice(0)) view.unmount();

    draw("/projects/CORE/issues");
    await screen.findByRole("region", { name: "Project board" });
    for (const view of mounted.splice(0)) view.unmount();
    window.localStorage.clear();

    draw("/projects/CORE/issues", { signedIn: false });
    await userEvent.click(await screen.findByRole("button", { name: "Board" }));
    await screen.findByRole("region", { name: "Project board" });
    const views = Object.keys(window.localStorage).filter((key) =>
      key.startsWith("dispatch.project.issue-view")
    );
    expect(views).toEqual([]);
  });

  test("PRJ-23 on the Board, Display shows Icebox and Done as full columns, kept for the person", async () => {
    draw("/projects/CORE/issues");
    await userEvent.click(await screen.findByRole("button", { name: "Board" }));
    await screen.findByRole("region", { name: "Project board" });
    expect(screen.getByLabelText("Done (collapsed)")).toBeDefined();
    await userEvent.click(screen.getByRole("button", { name: "Display" }));
    await userEvent.click(
      await screen.findByRole("menuitemcheckbox", { name: "Show Icebox & Done" })
    );
    await waitFor(() => screen.queryByLabelText("Done (collapsed)") === null);
    expect(window.localStorage.getItem("dispatch.project.board-edges:reader")).toBe("shown");
  });

  test("PRJ-24 on the Board, Display draws a lane for each priority, kept for the person", async () => {
    draw("/projects/CORE/issues");
    await userEvent.click(await screen.findByRole("button", { name: "Board" }));
    await screen.findByRole("region", { name: "Project board" });
    await userEvent.click(screen.getByRole("button", { name: "Display" }));
    await userEvent.click(await screen.findByRole("menuitemcheckbox", { name: "Show lanes" }));
    await screen.findByRole("region", { name: "No priority lane" });
    expect(window.localStorage.getItem("dispatch.project.board-lanes:reader")).toBe("shown");
  });
});
