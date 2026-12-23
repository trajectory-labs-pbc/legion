// What the issue page's browser tests share: the page opened with its flag on, and its parts.
import { expect, type Page } from "../test";

/** Turns the fork's issue page on in each page `page`'s context opens. */
export async function issuePageOn(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem(
      "tl-dispatch.flags",
      JSON.stringify({ state: { set: { "new-issue-page": true } }, version: 1 })
    );
  });
}

export async function openIssue(page: Page, path: string): Promise<void> {
  await issuePageOn(page);
  await page.goto(`/issues/${path}`);
  await expect(page.getByRole("navigation", { name: "Issue views" })).toBeVisible();
}

/** A part of a view, by its name. */
export const part = (page: Page, name: string) => page.getByRole("region", { exact: true, name });

/** The view that shows, by its tab. */
export const currentView = (page: Page) =>
  page.getByRole("navigation", { name: "Issue views" }).locator('[aria-current="page"]');
