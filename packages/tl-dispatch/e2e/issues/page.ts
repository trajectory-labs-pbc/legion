// What the Issues page's browser tests read on the page, and the New Issues flag they set before
// it loads; each read is found by its role, its label or its text.
import type { BrowserContext, Disposable, Locator } from "@playwright/test";

import { expect, type Page } from "../test";

/** Turns the New Issues flag on for every page the page or context loads, as the flags store
 *  keeps it. */
export const turnOnNewIssues = (target: Page | BrowserContext): Promise<Disposable> =>
  target.addInitScript(() =>
    window.localStorage.setItem(
      "tl-dispatch.flags",
      JSON.stringify({ state: { set: { "new-issues": true } }, version: 1 })
    )
  );

/** The page's title, the shown view's name. */
export const viewHeading = (page: Page, name: string): Locator =>
  page.getByRole("heading", { level: 1, name });

/** The list of issues. */
export const issueList = (page: Page): Locator => page.getByRole("list", { name: "Issues" });

/** The row of the issue titled `title`: the link that opens it. */
export const issueRow = (page: Page, title: string): Locator =>
  issueList(page).getByRole("link", { name: new RegExp(literal(title)) });

/** The fold of the group named `name`. */
export const groupFold = (page: Page, name: string): Locator =>
  issueList(page).getByRole("button", { name: new RegExp(`^${literal(name)}`) });

/** The count a group's header shows. */
export const groupCount = (page: Page, name: string): Locator =>
  groupFold(page, name).locator('[data-slot="count"]');

/** The rows the list draws. */
export const rows = (page: Page): Locator => issueList(page).locator('[data-slot="list-row"]');

const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const search = (page: Page): URLSearchParams => new URL(page.url()).searchParams;

const settingsHeading = (page: Page): Locator =>
  page.getByRole("heading", { level: 1, name: "Settings" });

/** Opens the Settings page, a page that is not the Issues page. */
export async function openSettings(page: Page): Promise<void> {
  await page.goto("/settings");
  await expect(settingsHeading(page)).toBeVisible();
}

/** Goes back one history entry, which must be the Settings page. */
export async function backToSettings(page: Page): Promise<void> {
  await page.goBack();
  await expect(settingsHeading(page)).toBeVisible();
}
