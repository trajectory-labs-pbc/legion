// Check `c-states`: the list's skeleton while its first read is out, its failure with Retry, its
// two empty states, and an address value the page does not know.
import type { Route } from "@playwright/test";

import { issueRow, search, turnOnNewIssues, viewHeading } from "./page";
import { expect, test } from "./seed";

/** The first read of the open issues, which only the Issues page asks. */
const OPEN_ISSUES = /\/api\/v1\/issues\?(.*&)?open=true(&|$)/u;
/** The later reads of what changed since the newest row the page holds. */
const CHANGED_ISSUES = /\/api\/v1\/issues\?(.*&)?updated_since=/u;

test.beforeEach(async ({ page }) => {
  await turnOnNewIssues(page);
});

test("c-states ES4 a first read still out draws the skeleton, then the rows", async ({
  issues,
  page,
}) => {
  const seeded = await issues.issue({ title: "Arrives late" });
  const held: Route[] = [];
  await page.route(OPEN_ISSUES, (route) => {
    held.push(route);
  });
  await issues.open();
  await expect(page.getByRole("status", { name: "Loading issues" })).toBeVisible();
  for (const route of held.splice(0)) await route.fallback();
  await page.unroute(OPEN_ISSUES);
  await expect(issueRow(page, seeded.title)).toBeVisible();
  await expect(page.getByRole("status", { name: "Loading issues" })).toHaveCount(0);
});

test("c-states ER1 a failed first read draws the failure, and Retry reads again", async ({
  issues,
  page,
}) => {
  const seeded = await issues.issue({ title: "After the retry" });
  let down = true;
  await page.route(OPEN_ISSUES, (route) =>
    down
      ? route.fulfill({ json: { code: "INTERNAL", error: "down" }, status: 500 })
      : route.fallback()
  );
  await issues.open();
  const failure = page.locator('[data-slot="error-state"]');
  await expect(failure).toBeVisible();
  down = false;
  await failure.getByRole("button", { name: "Retry" }).click();
  await expect(issueRow(page, seeded.title)).toBeVisible();
});

test("c-states ES1 a view with no open issue says so, with nothing to clear", async ({ page }) => {
  // The view's own address, with no project beside it; both reads answer none, so a later
  // refresh brings back no seeded issue.
  await page.route(OPEN_ISSUES, (route) => route.fulfill({ json: [] }));
  await page.route(CHANGED_ISSUES, (route) => route.fulfill({ json: [] }));
  await page.goto("/issues?view=triage&status=triage");
  await expect(viewHeading(page, "Triage")).toBeVisible();
  const empty = page.locator('[data-slot="empty-state"]');
  await expect(empty.getByText("No open issues")).toBeVisible();
  await expect(empty.getByRole("button")).toHaveCount(0);
});

test("c-states ES2 filters that keep no row offer Clear filters", async ({ issues, page }) => {
  await issues.issue({ title: "Unlabelled" });
  await issues.open([
    ["view", "all"],
    ["label", "no-such-label"],
  ]);
  const empty = page.locator('[data-slot="empty-state"]');
  await expect(empty.getByText("No matching issues")).toBeVisible();
  await empty.getByRole("button", { name: "Clear filters" }).click();
  await expect.poll(() => search(page).getAll("label")).toEqual([]);
});

test("c-states an unknown value is named, and Reset view opens the view's own address", async ({
  issues,
  page,
}) => {
  await issues.open([
    ["view", "all"],
    ["status", "parked"],
  ]);
  await expect(page.getByText(/status "parked"/u)).toBeVisible();
  await page.getByRole("link", { name: "Reset view" }).click();
  await expect.poll(() => search(page).toString()).toBe("view=all");
});
