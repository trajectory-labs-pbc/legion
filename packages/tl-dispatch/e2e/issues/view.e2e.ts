// Check `c-view`'s first cases: who holds each row, opening a row, the group headers, Show more,
// the address as the whole view (a new context, a second reader, Back), and Clear filters.
import { sessionCookie } from "../../../dispatch/e2e/api";
import { personCookies } from "../flows";
import { deployed, runName } from "../test";
import {
  backToSettings,
  groupCount,
  groupFold,
  issueList,
  issueRow,
  openSettings,
  rows,
  search,
  turnOnNewIssues,
  viewHeading,
} from "./page";
import { expect, test } from "./seed";

test.beforeEach(async ({ page }) => {
  await turnOnNewIssues(page);
});

test("c-view a row shows a session's claim, a person's claim, else the assignee", async ({
  issues,
  page,
}) => {
  const reader = await issues.reader();
  const [bySession, byPerson, assigned] = await Promise.all([
    issues.issue({ title: "Held by a session", assignee: reader }),
    issues.issue({ title: "Held by the reader", assignee: reader }),
    issues.issue({ title: "Only assigned", assignee: reader }),
  ]);
  await issues.claimBySession(bySession.key, "issues-e2e-session", "Issues tester");
  await issues.claimByReader(byPerson.key);
  await issues.open();
  await expect(
    issueRow(page, bySession.title).getByRole("img", { name: "Claimed by Issues tester" })
  ).toBeVisible();
  await expect(
    issueRow(page, byPerson.title).getByRole("img", { name: `Claimed by ${reader}` })
  ).toBeVisible();
  await expect(
    issueRow(page, assigned.title).getByRole("img", { name: `Assigned to ${reader}` })
  ).toBeVisible();
});

test("c-view a click on a row opens its issue, and so does Enter on a focused row", async ({
  issues,
  page,
}) => {
  const [first, second] = await Promise.all([
    issues.issue({ title: "Opened by a click" }),
    issues.issue({ title: "Opened by Enter" }),
  ]);
  await issues.open();
  await issueRow(page, first.title).click();
  await expect(page).toHaveURL(new RegExp(`/issues/${first.key}$`, "u"));
  await page.goBack();
  await issueRow(page, second.title).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/issues/${second.key}$`, "u"));
});

test("c-view a group header names its group, counts its rows and folds them", async ({
  issues,
  page,
}) => {
  const [ready, started] = await Promise.all([
    issues.issue({ title: "Ready work", status: "todo" }),
    issues.issue({ title: "Started work", status: "in_progress" }),
  ]);
  await issues.issue({ title: "Started too", status: "testing" });
  await issues.open([
    ["view", "all"],
    ["group", "status"],
  ]);
  await expect(groupCount(page, "Ready")).toHaveText("1");
  await expect(groupCount(page, "In flight")).toHaveText("2");
  await groupFold(page, "In flight").click();
  await expect(groupFold(page, "In flight")).toHaveAttribute("aria-expanded", "false");
  await expect(issueRow(page, started.title)).toHaveCount(0);
  await expect(issueRow(page, ready.title)).toBeVisible();
  await groupFold(page, "In flight").click();
  await expect(issueRow(page, started.title)).toBeVisible();
});

test("c-view a group of 60 draws 50 rows, and Show more draws the other 10", async ({
  issues,
  page,
}) => {
  await issues.many(60, "Bulk task");
  await issues.open([
    ["view", "all"],
    ["group", "none"],
  ]);
  await expect(rows(page)).toHaveCount(50);
  await issueList(page).getByRole("button", { name: "Show 10 more" }).click();
  await expect(rows(page)).toHaveCount(60);
});

test("c-view the address opens the same view in a new context", async ({
  issues,
  page,
  emptyContext,
}) => {
  const [kept] = await Promise.all([
    issues.issue({ title: "Kept by the filter", status: "todo", priority: 1 }),
    issues.issue({ title: "Left out by the filter", status: "backlog" }),
  ]);
  await issues.open([
    ["view", "all"],
    ["status", "todo"],
    ["group", "priority"],
  ]);
  await expect(issueRow(page, kept.title)).toBeVisible();
  const address = page.url();
  await emptyContext.addCookies(await personCookies());
  await turnOnNewIssues(emptyContext);
  const other = await emptyContext.newPage();
  await other.goto(address);
  await expect(viewHeading(other, "All issues")).toBeVisible();
  await expect(groupFold(other, "P1")).toBeVisible();
  await expect(issueRow(other, kept.title)).toBeVisible();
  await expect(rows(other)).toHaveCount(1);
});

test("c-view one Assigned to me link shows each reader their own issues", async ({
  issues,
  page,
  emptyContext,
}) => {
  test.skip(deployed, "a deployed run signs in one person");
  const reader = await issues.reader();
  const [mine, theirs] = await Promise.all([
    issues.issue({ title: "The reader's issue", assignee: reader }),
    issues.issue({ title: "Bob's issue", assignee: "bob" }),
  ]);
  const address = await issues.address([
    ["view", "mine"],
    ["assignee", "me"],
  ]);
  await page.goto(address);
  await expect(issueRow(page, mine.title)).toBeVisible();
  await expect(issueRow(page, theirs.title)).toHaveCount(0);
  await emptyContext.addCookies([await sessionCookie("bob")]);
  await turnOnNewIssues(emptyContext);
  const bob = await emptyContext.newPage();
  await bob.goto(address);
  await expect(issueRow(bob, theirs.title)).toBeVisible();
  await expect(issueRow(bob, mine.title)).toHaveCount(0);
});

test("c-view a filter change leaves no history entry, so Back leaves the page", async ({
  issues,
  page,
}) => {
  await issues.issue({ title: "Filtered", status: "todo" });
  await openSettings(page);
  await issues.open([
    ["view", "all"],
    ["status", "todo"],
  ]);
  await page.getByRole("button", { name: /^Remove the filter Status / }).click();
  await expect.poll(() => search(page).getAll("status")).toEqual([]);
  await backToSettings(page);
});

test("c-view Clear filters writes back the view's own filters and keeps its grouping", async ({
  issues,
  page,
}) => {
  const reader = await issues.reader();
  const cleared = await issues.issue({ title: "Cleared", status: "todo", assignee: reader });
  await issues.open([
    ["view", "mine"],
    ["assignee", "me"],
    ["status", "todo"],
    ["group", "project"],
  ]);
  await page.getByRole("button", { name: "Clear filters" }).first().click();
  await expect.poll(() => search(page).getAll("status")).toEqual([]);
  expect(search(page).getAll("project")).toEqual([]);
  expect(search(page).getAll("assignee")).toEqual(["me"]);
  expect(search(page).get("view")).toBe("mine");
  expect(search(page).get("group")).toBe("project");
  // The test's own project is a group of its own, whatever else the reader holds.
  const project = await issues.project();
  await expect(groupFold(page, `${runName} issues ${project}`)).toBeVisible();
  await expect(issueRow(page, cleared.title)).toBeVisible();
  await expect(page.getByRole("button", { name: "Clear filters" })).toHaveCount(0);
});
