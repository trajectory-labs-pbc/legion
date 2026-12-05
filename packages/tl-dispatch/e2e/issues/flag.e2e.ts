// Check `c-flag`: the Issues page exists only while the New Issues flag is on. Off, its address
// draws the not-found page and asks Dispatch for no issue list, and the sidebar and G U leave it
// out; on, the sidebar lists it after the Inbox and G U opens it.
import { SIDEBAR } from "../accessibility-regions";
import { openSettings, turnOnNewIssues, viewHeading } from "./page";
import { expect, test } from "./seed";

/** Whether a request reads the Issues page's store, its open issues or its changes, as only the
 *  Issues page does. */
const asksOpenIssues = (url: string) => {
  const parsed = new URL(url);
  return (
    parsed.pathname === "/api/v1/issues" &&
    (parsed.searchParams.get("open") === "true" || parsed.searchParams.has("updated_since"))
  );
};

test("c-flag with the flag off, /issues is not found, reads no open issues, and nothing links to it", async ({
  page,
}) => {
  const asked: string[] = [];
  page.on("request", (request) => {
    if (asksOpenIssues(request.url())) asked.push(request.url());
  });
  await page.goto("/issues");
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  await expect(page.locator(SIDEBAR).getByRole("link", { name: "Issues" })).toHaveCount(0);
  await openSettings(page);
  await page.keyboard.press("g");
  await page.keyboard.press("u");
  await expect(page).toHaveURL(/\/settings$/u);
  expect(asked).toEqual([]);
});

test("c-flag with the flag on, the sidebar lists Issues after the Inbox and G U opens it", async ({
  issues,
  page,
}) => {
  await turnOnNewIssues(page);
  await issues.issue({ title: "Seed the list", assignee: await issues.reader() });
  await openSettings(page);
  const names = await page.locator(SIDEBAR).getByRole("link").allTextContents();
  const inbox = names.findIndex((name) => name.startsWith("Inbox"));
  expect(names[inbox + 1]).toBe("Issues");
  await page.keyboard.press("g");
  await page.keyboard.press("u");
  await expect(viewHeading(page, "Assigned to me")).toBeVisible();
  await expect(page).toHaveURL(/\/issues\?view=mine&assignee=me$/u);
});
