// The prototype's screenshot tour: each surface seeds its records, then each stop is opened and
// photographed in light and dark at a wide and a phone width. CI uploads the files
// (fork-checks.yaml), and the pull request's body shows them.
import { existsSync } from "node:fs";

import { deployed, expect, type Page, test } from "../test";
import { SURFACES } from "./surfaces";

const WIDTHS = [1440, 390] as const;
const SCHEMES = ["light", "dark"] as const;

/** The left x of a part's box, or undefined when the page draws none. */
async function leftOf(page: Page, selector: string): Promise<number | undefined> {
  const part = page.locator(selector).first();
  if ((await part.count()) === 0) return undefined;
  return (await part.boundingBox())?.x;
}

/**
 * GP2: the view header's h1, the first group header's fold mark and the first list row's first
 * glyph or text start at the same x, the gutter. A title the first tab repeats is for readers
 * alone and draws no box, so the first tab stands for it, as on the Inbox. A row's first glyph is
 * its leading part's content: the leading part's own box reaches back over the row's padding, as
 * its selection zone.
 */
async function expectGutterAligned(page: Page, where: string) {
  if ((await page.locator("[data-slot=list-row-content]").count()) === 0) return;
  const h1 = page.locator("h1").first();
  if ((await h1.count()) === 0) return;
  const heading = await h1.boundingBox();
  const title =
    heading !== null && heading.width > 1
      ? heading
      : await page.locator("[data-slot=view-header] [data-slot=nav-row]").first().boundingBox();
  expect(title, `${where}: the header draws a title or a tab`).not.toBeNull();
  if (title === null) return;
  const row = page.locator("[data-slot=list-row]").first();
  const leading = row.locator(":scope > span:first-child:not([data-slot]) > span").first();
  const first =
    (await leading.count()) > 0
      ? await leading.boundingBox()
      : await row.locator("[data-slot=list-row-content]").boundingBox();
  expect(first, `${where}: the first row draws`).not.toBeNull();
  const rowOff = Math.abs((first?.x ?? 0) - title.x);
  expect(rowOff, `${where}: the first row's start`).toBeLessThanOrEqual(1);
  const fold = await leftOf(page, "[data-slot=group-header] svg");
  if (fold !== undefined) {
    const foldOff = Math.abs(fold - title.x);
    expect(foldOff, `${where}: the first group header's start`).toBeLessThanOrEqual(1);
  }
}

for (const surface of SURFACES) {
  test(`the prototype's ${surface.name}`, async ({ page }, testInfo) => {
    test.skip(deployed, "the tour seeds a fresh database, so it runs in the local mode only");
    test.setTimeout(180_000);
    const stops = await surface.seed();
    for (const stop of stops) {
      for (const width of WIDTHS) {
        await page.setViewportSize({ height: 900, width });
        await page.goto(stop.path);
        await stop.ready(page);
        await expectGutterAligned(page, `${surface.name} ${stop.name} at ${width} px`);
        await stop.open?.(page);
        // At rest: no focus ring in the picture.
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        for (const colorScheme of SCHEMES) {
          await page.emulateMedia({ colorScheme });
          const path = testInfo.outputPath(
            `${surface.name}-${stop.name}-${width}-${colorScheme}.png`
          );
          await page.screenshot({ animations: "disabled", path });
          expect(existsSync(path)).toBe(true);
        }
        await page.emulateMedia({ colorScheme: "light" });
      }
    }
  });
}
