// What the Inbox's browser tests read on the page, each found by its role, its label or its
// text, never by an upstream class or test ID.
import type { Locator } from "@playwright/test";

import { controlName } from "../../../dispatch/web/src/features/inbox/ask-name";
import { expect, type Page } from "../test";
import type { Seeded } from "./seed";

export const inboxHeading = (page: Page): Locator =>
  page.getByRole("heading", { level: 1, name: "Inbox" });

const settingsHeading = (page: Page): Locator =>
  page.getByRole("heading", { level: 1, name: "Settings" });

/** Opens the Settings page, a page that is not the Inbox. */
export async function openSettings(page: Page): Promise<void> {
  await page.goto("/settings");
  await expect(settingsHeading(page)).toBeVisible();
}

/** Goes back one history entry, which must be the Settings page. */
export async function backToSettings(page: Page): Promise<void> {
  await page.goBack();
  await expect(settingsHeading(page)).toBeVisible();
}

const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** What the mark checkbox of `seeded`'s row in upstream's drawer is called. An ask's is
 *  upstream's control name, with "ask N of M" after the key when its issue has more than one; a
 *  thread's names its whole line, which a test matches by its first line. */
function markName(seeded: Seeded): RegExp | string {
  if (seeded.kind === "thread") return seeded.text.split("\n", 1)[0] ?? seeded.text;
  const ask = { id: seeded.id, issue_key: seeded.issue, question: seeded.text };
  const key = literal(seeded.issue);
  const name = literal(controlName(ask, undefined, seeded.text));
  return new RegExp(`^Select ${name.replace(key, `${key}(, ask \\d+ of \\d+)?`)}$`);
}

/** The row of `seeded`, in `scope`: the page's main region, the fork's list, or the drawer,
 *  upstream's. The fork's row of an ask shows its question; a thread's issue holds that thread
 *  alone, so its row is found by the issue's key. */
export function row(scope: Locator, seeded: Seeded): Locator {
  const text =
    seeded.kind === "thread"
      ? new RegExp(`\\b${literal(seeded.issue)}(?!\\d)`)
      : seeded.text.split("\n", 1)[0];
  const mark = scope.page().getByRole("checkbox", { name: markName(seeded) });
  return scope
    .locator('[data-slot="list-row"]')
    .filter({ hasText: text })
    .or(scope.getByRole("listitem").filter({ has: mark }));
}

/** The page's own list, beside the drawer's. */
export const main = (page: Page): Locator => page.getByRole("main");

/** Waits for the row of `seeded` to be the one the reading pane shows. */
export function expectOpen(page: Page, seeded: Seeded): Promise<void> {
  return expect(row(main(page), seeded)).toHaveAttribute("aria-current", "true");
}

/** The pane beside the list, or the peek over it, that shows the open row. */
export const readingPane = (page: Page): Locator =>
  page.getByRole("region", { name: "Reading pane" });

export const search = (page: Page): URLSearchParams => new URL(page.url()).searchParams;

/** Takes the focus off whatever holds it, so the Inbox's keys act. */
export async function focusPage(page: Page): Promise<void> {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
}

/** The top of `locator`'s box, which must be drawn. */
export async function topOf(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error("the element has no box");
  return box.y;
}

/** Scrolls whatever holds `locator` so that it sits at the middle of what shows. */
export function centre(locator: Locator): Promise<void> {
  return locator.evaluate((element) => element.scrollIntoView({ block: "center" }));
}
