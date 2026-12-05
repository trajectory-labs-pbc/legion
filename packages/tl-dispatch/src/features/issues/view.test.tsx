import { afterEach, describe, expect, test } from "bun:test";
import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";

import { openIssuesKey } from "@/data/issues/reads";
import { sessionKey } from "@/data/session";
import { useFlags } from "@/stores/flags";
import type { IssueSummary } from "@/upstream/contract";
import { appKeymap } from "@/upstream/keys";
import { renderApp } from "../../../tests/app";
import { issueRow } from "../../../tests/issues";
import { press } from "../../../tests/keymap";
import type { Move } from "../../../tests/navigation";
import { answerReads, holdReads, json, readFailed, waitFor } from "../../../tests/network";
import { reader, signedInClient } from "../../../tests/writes";
import { IssuesPage } from "./page";

const ROWS = [
  issueRow({ key: "CORE-1", title: "Fix the sign-in", priority: 1, assignee: "reader" }),
  issueRow({ key: "CORE-2", title: "Write the notes", status: "in_progress", assignee: "ada" }),
  issueRow({ key: "WEB-3", title: "Tidy the header", status: "triage", assignee: "reader" }),
  issueRow({ key: "OPS-4", title: "Rotate the keys", status: "backlog", priority: 0 }),
];
const PROJECTS = [
  { key: "CORE", name: "Core" },
  { key: "WEB", name: "Web" },
  { key: "OPS", name: "Ops" },
];

const mounted: { unmount(): void }[] = [];
const addresses: string[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  addresses.splice(0);
});

/** The address the page is at, after each move. */
function Where() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    addresses.push(`${pathname}${search}`);
  }, [pathname, search]);
  return null;
}
const at = () => addresses.at(-1);

const query = (url: string) => new URL(url, "http://localhost").searchParams;

/** Answers the open issues with `rows`, the pins with `pins` and the projects. */
function answer(rows: readonly IssueSummary[], pins: readonly string[] = []) {
  answerReads(["/api/v1/projects"], () => json(PROJECTS));
  return answerReads(["/api/v1/issues"], (url) =>
    query(url).get("pinned") === "true"
      ? json(rows.filter((row) => pins.includes(row.key)))
      : json(rows)
  ).asked;
}

interface DrawOptions {
  on?: boolean;
  login?: string;
  move?: Move;
}

/** The page at `path`, as `login`, with the flag `on`. An issue's page is only its address. */
function draw(path: string, { on = true, login = reader.login, move }: DrawOptions = {}) {
  const client = signedInClient();
  client.setQueryData(sessionKey, { ...reader, login });
  useFlags.getState().turn("new-issues", on);
  mounted.push(
    renderApp(
      <>
        <Routes>
          <Route element={<IssuesPage />} path="/issues" />
          <Route element={null} path="*" />
        </Routes>
        <Where />
      </>,
      { path, client, move }
    )
  );
  return client;
}

/** The page once its reads landed and the skeleton let go. */
async function drawn(path: string, options?: DrawOptions) {
  const client = draw(path, options);
  await screen.findByRole("heading", { level: 1 });
  await waitFor(() => client.isFetching() === 0);
  await waitFor(() => screen.queryByRole("status", { name: "Loading issues" }) === null);
  return client;
}

const headers = () =>
  [...document.querySelectorAll<HTMLElement>('[data-slot="group-header"] button')].map(
    (header) => header.textContent
  );
const titles = () =>
  [...document.querySelectorAll('[data-slot="list-row"]')].map(
    (row) => ROWS.find((issue) => row.textContent?.includes(issue.title))?.key ?? "?"
  );

describe("the Issues page", () => {
  test("c-flag with the New Issues flag off, it is not found and reads no issue", async () => {
    const asked = answer(ROWS);
    draw("/issues?view=all", { on: false });
    expect(await screen.findByText(/not found/i)).toBeDefined();
    expect(asked.filter((url) => query(url).get("open") === "true")).toHaveLength(0);
  });

  test("R4 a bare address opens Assigned to me, grouped by project", async () => {
    answer(ROWS);
    await drawn("/issues");
    expect(at()).toBe("/issues?view=mine&assignee=me");
    expect(screen.getByRole("heading", { level: 1, name: "Assigned to me" })).toBeDefined();
    expect(headers()).toEqual(["Core1", "Web1"]);
    expect(titles()).toEqual(["CORE-1", "WEB-3"]);
  });

  test("two readers of one link each see their own issues", async () => {
    answer(ROWS);
    await drawn("/issues?view=mine&assignee=me", { login: "ada" });
    expect(titles()).toEqual(["CORE-2"]);
  });

  test("R9 All issues groups by status group, P0 first, and shows no Done group", async () => {
    answer([...ROWS, issueRow({ key: "CORE-9", title: "Old work", status: "done" })]);
    await drawn("/issues?view=all");
    expect(headers()).toEqual(["Not started2", "Ready1", "In flight1"]);
    expect(titles()).toEqual(["OPS-4", "WEB-3", "CORE-1", "CORE-2"]);
  });

  test("a group header folds its rows, and opens them again", async () => {
    answer(ROWS);
    await drawn("/issues?view=all");
    await userEvent.click(screen.getByRole("button", { name: /^Not started/ }));
    expect(titles()).toEqual(["CORE-1", "CORE-2"]);
    await userEvent.click(screen.getByRole("button", { name: /^Not started/ }));
    expect(titles()).toHaveLength(4);
  });

  test("a group of 60 draws 50 rows, and Show more draws the other 10", async () => {
    const many = Array.from({ length: 60 }, (_, index) =>
      issueRow({ key: `CORE-${index + 100}`, title: `Task ${index}` })
    );
    answer(many);
    await drawn("/issues?view=all");
    const rows = () => document.querySelectorAll('[data-slot="list-row"]');
    expect(rows()).toHaveLength(50);
    await userEvent.click(screen.getByRole("button", { name: "Show 10 more in Ready" }));
    expect(rows()).toHaveLength(60);
  });

  test("a row links to its issue, and a click opens it", async () => {
    answer(ROWS);
    // The issue's page starts its reads on intent; they stay out.
    holdReads("/api/v1/issues/:key");
    await drawn("/issues?view=all&group=none");
    const row = screen.getByRole("link", { name: /Fix the sign-in/ });
    expect(row.getAttribute("href")).toBe("/issues/CORE-1");
    await userEvent.click(row);
    expect(at()).toBe("/issues/CORE-1");
  });

  test("LR4 Enter after a hover opens the hovered issue", async () => {
    answer(ROWS);
    // The issue's page starts its reads on intent; they stay out.
    holdReads("/api/v1/issues/:key");
    await drawn("/issues?view=all&group=none");
    act(() => {
      fireEvent.pointerMove(screen.getByRole("link", { name: /Write the notes/ }));
    });
    expect(document.activeElement).toBe(document.body);
    act(() => {
      press(appKeymap, "Enter");
    });
    expect(at()).toBe("/issues/CORE-2");
  });

  test("Enter on a focused row opens its issue", async () => {
    answer(ROWS);
    // The issue's page starts its reads on intent; they stay out.
    holdReads("/api/v1/issues/:key");
    await drawn("/issues?view=all&group=none");
    act(() => screen.getByRole("link", { name: /Rotate the keys/ }).focus());
    await userEvent.keyboard("{Enter}");
    expect(at()).toBe("/issues/OPS-4");
  });

  test("Enter on a focused group header folds its group, though a row is highlighted", async () => {
    answer(ROWS);
    await drawn("/issues?view=all");
    const before = at();
    act(() => {
      fireEvent.pointerMove(screen.getByRole("link", { name: /Write the notes/ }));
    });
    const header = screen.getByRole("button", { name: /^Not started/ });
    act(() => header.focus());
    expect(press(appKeymap, "Enter")).toBe(false);
    await userEvent.keyboard("{Enter}");
    expect(header.getAttribute("aria-expanded")).toBe("false");
    expect(titles()).toEqual(["CORE-1", "CORE-2"]);
    expect(at()).toBe(before);
  });

  test("Enter on a focused Show more draws more rows, though a row is highlighted", async () => {
    const many = Array.from({ length: 60 }, (_, index) =>
      issueRow({ key: `CORE-${index + 100}`, title: `Task ${index}` })
    );
    answer(many);
    await drawn("/issues?view=all");
    const before = at();
    act(() => {
      fireEvent.pointerMove(screen.getByRole("link", { name: /Task 3(?!\d)/ }));
    });
    act(() => screen.getByRole("button", { name: "Show 10 more in Ready" }).focus());
    expect(press(appKeymap, "Enter")).toBe(false);
    await userEvent.keyboard("{Enter}");
    expect(document.querySelectorAll('[data-slot="list-row"]')).toHaveLength(60);
    expect(at()).toBe(before);
  });

  test("the address is the whole view: filters, grouping and order read back as written", async () => {
    answer(ROWS);
    await drawn("/issues?view=all&status=todo&status=triage&group=priority&order=updated");
    expect(headers()).toEqual(["P11", "No priority1"]);
    expect(titles()).toEqual(["CORE-1", "WEB-3"]);
    const written = at() ?? "";
    for (const view of mounted.splice(0)) view.unmount();
    await drawn(written);
    expect(headers()).toEqual(["P11", "No priority1"]);
  });

  test("Clear filters keeps the view and its grouping", async () => {
    answer(ROWS);
    await drawn("/issues?view=all&status=todo&group=priority");
    const [clear] = screen.getAllByRole("button", { name: "Clear filters" });
    if (clear === undefined) throw new Error("no Clear filters");
    await userEvent.click(clear);
    expect(at()).toBe("/issues?view=all&group=priority");
    expect(titles()).toHaveLength(4);
  });

  test("R4.7 Clear filters on a built-in view writes back its own filters and keeps the display", async () => {
    answer(ROWS);
    await drawn("/issues?view=mine&assignee=me&label=bug&group=priority");
    const [clear] = screen.getAllByRole("button", { name: "Clear filters" });
    if (clear === undefined) throw new Error("no Clear filters");
    await userEvent.click(clear);
    expect(at()).toBe("/issues?view=mine&assignee=me&group=priority");
    expect(titles()).toEqual(["CORE-1", "WEB-3"]);
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
  });

  test("R4.7 a built-in view with only its own filters has no Clear filters", async () => {
    answer(ROWS);
    await drawn("/issues?view=mine&assignee=me");
    expect(titles()).toEqual(["CORE-1", "WEB-3"]);
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
  });

  test("R4.7 a view whose own chip was removed keeps Clear filters, which brings it back", async () => {
    answer(ROWS);
    await drawn("/issues?view=mine&assignee=me");
    await userEvent.click(screen.getByRole("button", { name: /^Remove the filter/ }));
    expect(at()).toBe("/issues?view=mine");
    expect(titles()).toHaveLength(4);
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(at()).toBe("/issues?view=mine&assignee=me");
    expect(titles()).toEqual(["CORE-1", "WEB-3"]);
  });

  test("ES1 an empty view says the view holds no open issue", async () => {
    answer(ROWS.filter((row) => row.status !== "triage"));
    await drawn("/issues?view=triage&status=triage");
    const empty = document.querySelector<HTMLElement>('[data-slot="empty-state"]');
    if (empty === null) throw new Error("no empty state");
    expect(within(empty).getByText("No open issues")).toBeDefined();
    expect(within(empty).queryByRole("button")).toBeNull();
  });

  test("ES2 filters that keep no row offer Clear filters", async () => {
    answer(ROWS);
    await drawn("/issues?view=all&label=nothing");
    const empty = document.querySelector<HTMLElement>('[data-slot="empty-state"]');
    if (empty === null) throw new Error("no empty state");
    expect(within(empty).getByText("No matching issues")).toBeDefined();
    await userEvent.click(within(empty).getByRole("button", { name: "Clear filters" }));
    expect(titles()).toHaveLength(4);
  });

  test("an unknown value is named, and Reset view links to the view's own address", async () => {
    answer(ROWS);
    await drawn("/issues?view=all&status=parked");
    expect(screen.getByText(/status "parked"/)).toBeDefined();
    expect(screen.getByRole("link", { name: "Reset view" }).getAttribute("href")).toBe(
      "/issues?view=all"
    );
  });

  test("ES5 a move to Pinned keeps the rows until the pins answer", async () => {
    answerReads(["/api/v1/projects"], () => json(PROJECTS));
    const pins = Promise.withResolvers<Response>();
    answerReads(["/api/v1/issues"], (url) =>
      query(url).get("pinned") === "true" ? pins.promise : json(ROWS)
    );
    const move: Move = {};
    const client = draw("/issues?view=all&group=none", { move });
    await screen.findByRole("link", { name: /Rotate the keys/ });
    act(() => move.to?.("/issues?view=pinned&pinned=1&group=none"));
    expect(screen.getByRole("heading", { level: 1, name: "Pinned" })).toBeDefined();
    expect(titles()).toEqual(["OPS-4", "CORE-1", "CORE-2", "WEB-3"]);
    expect(screen.queryByRole("status", { name: "Loading issues" })).toBeNull();
    await act(async () => pins.resolve(json(ROWS.filter((row) => row.key === "OPS-4"))));
    await waitFor(() => client.isFetching() === 0);
    await waitFor(() => titles().length === 1);
    expect(titles()).toEqual(["OPS-4"]);
  });

  test("ES5 failed pins draw their failure, not the rows, and so does their Retry", async () => {
    answerReads(["/api/v1/projects"], () => json(PROJECTS));
    const retried = Promise.withResolvers<Response>();
    let pinReads = 0;
    answerReads(["/api/v1/issues"], (url) => {
      if (query(url).get("pinned") !== "true") return json(ROWS);
      pinReads += 1;
      return pinReads === 1 ? readFailed() : retried.promise;
    });
    const move: Move = {};
    const client = draw("/issues?view=all&group=none", { move });
    await screen.findByRole("link", { name: /Rotate the keys/ });
    // The pins' read failed while the list did not count it.
    await waitFor(() => client.isFetching() === 0 && pinReads === 1);
    act(() => move.to?.("/issues?view=pinned&pinned=1&group=none"));
    const retry = await screen.findByRole("button", { name: "Retry" });
    expect(titles()).toEqual([]);
    await userEvent.click(retry);
    await waitFor(() => pinReads === 2);
    expect(titles()).toEqual([]);
    await act(async () => retried.resolve(json(ROWS.filter((row) => row.key === "OPS-4"))));
    await waitFor(() => titles().length === 1);
    expect(titles()).toEqual(["OPS-4"]);
  });

  test("ES5 a move from an empty list draws no empty state while the pins are out", async () => {
    answerReads(["/api/v1/projects"], () => json(PROJECTS));
    const pins = Promise.withResolvers<Response>();
    answerReads(["/api/v1/issues"], (url) =>
      query(url).get("pinned") === "true" ? pins.promise : json(ROWS)
    );
    const move: Move = {};
    draw("/issues?view=all&label=nothing", { move });
    await screen.findByText("No matching issues");
    act(() => move.to?.("/issues?view=pinned&pinned=1"));
    expect(screen.getByRole("heading", { level: 1, name: "Pinned" })).toBeDefined();
    expect(document.querySelector('[data-slot="empty-state"]')).toBeNull();
    expect(await screen.findByRole("status", { name: "Loading issues" })).toBeDefined();
    expect(document.querySelector('[data-slot="empty-state"]')).toBeNull();
  });

  test("a failed refresh keeps the rows and shows the failure with Retry", async () => {
    answerReads(["/api/v1/projects"], () => json(PROJECTS));
    answerReads(["/api/v1/issues"], (url) =>
      query(url).has("updated_since") ? readFailed() : json(ROWS)
    );
    const client = await drawn("/issues?view=all&group=none");
    await act(() => client.refetchQueries({ queryKey: openIssuesKey }));
    const failure = await screen.findByRole("alert");
    expect(within(failure).getByRole("button", { name: "Retry" })).toBeDefined();
    expect(titles()).toHaveLength(4);
  });

  test("ES4 a read still out draws the skeleton after a moment", async () => {
    holdReads("/api/v1/issues", "/api/v1/projects");
    draw("/issues?view=all");
    expect(await screen.findByRole("status", { name: "Loading issues" })).toBeDefined();
  });

  test("ER1 a failed first read draws the failure with Retry", async () => {
    answerReads(["/api/v1/projects"], () => json(PROJECTS));
    answerReads(["/api/v1/issues"], () => readFailed());
    draw("/issues?view=all");
    expect(await screen.findByRole("button", { name: "Retry" })).toBeDefined();
  });
});
