// Keeps the Issues page's screenshots, light and dark, at 1440, 768 and 390 px, for the pull
// request's design review (test-results, which CI uploads): the list grouped by status group,
// Assigned to me by project, filters that keep no row, an unknown value, and a failed read.
import type { Page, TestInfo } from "@playwright/test";

import { issueRow, turnOnNewIssues, viewHeading } from "./page";
import { expect, test } from "./seed";

const WIDTHS = [1440, 768, 390] as const;
const SCHEMES = ["light", "dark"] as const;

/** The first read of the open issues, which only the Issues page asks. */
const OPEN_ISSUES = /\/api\/v1\/issues\?(.*&)?open=true(&|$)/u;

/** Light and dark screenshots of the page at each width, named `name`. */
async function keep(page: Page, testInfo: TestInfo, name: string) {
  for (const width of WIDTHS) {
    await page.setViewportSize({ height: 900, width });
    for (const colorScheme of SCHEMES) {
      await page.emulateMedia({ colorScheme });
      await page.screenshot({
        animations: "disabled",
        path: testInfo.outputPath(`issues-${name}-${width}-${colorScheme}.png`),
      });
    }
  }
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ height: 900, width: 1440 });
}

test("c-states the Issues page's screenshots for the design review", async ({
  issues,
  page,
}, testInfo) => {
  await turnOnNewIssues(page);
  const reader = await issues.reader();
  const [held] = await Promise.all([
    issues.issue({
      title: "Fix the sign-in",
      status: "in_progress",
      priority: 1,
      assignee: reader,
    }),
    issues.issue({ title: "Write the notes", status: "todo", priority: 2, labels: ["docs"] }),
    issues.issue({
      title: "Tidy the header",
      status: "triage",
      assignee: reader,
      labels: ["ui", "bug", "small"],
    }),
    issues.issue({ title: "Plan the release", status: "backlog", priority: 1 }),
  ]);
  await issues.claimBySession(held.key, "issues-preview-session", "Builder");

  await issues.open([
    ["view", "all"],
    ["group", "status"],
  ]);
  await expect(issueRow(page, held.title)).toBeVisible();
  await keep(page, testInfo, "all-by-status");

  await issues.open([
    ["view", "mine"],
    ["assignee", "me"],
  ]);
  await expect(viewHeading(page, "Assigned to me")).toBeVisible();
  await expect(issueRow(page, held.title)).toBeVisible();
  await keep(page, testInfo, "mine-by-project");

  await issues.open([
    ["view", "all"],
    ["label", "no-such-label"],
  ]);
  await expect(
    page.locator('[data-slot="empty-state"]').getByText("No matching issues")
  ).toBeVisible();
  await keep(page, testInfo, "filtered-empty");

  await issues.open([
    ["view", "all"],
    ["status", "parked"],
  ]);
  await expect(page.getByRole("link", { name: "Reset view" })).toBeVisible();
  await keep(page, testInfo, "unknown-value");

  await page.route(OPEN_ISSUES, (route) =>
    route.fulfill({ json: { code: "INTERNAL", error: "down" }, status: 500 })
  );
  await issues.open();
  await expect(
    page.locator('[data-slot="error-state"]').getByRole("button", { name: "Retry" })
  ).toBeVisible();
  await keep(page, testInfo, "failure");
});
