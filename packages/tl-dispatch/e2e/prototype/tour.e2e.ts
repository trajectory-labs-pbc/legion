// The prototype's screenshot tour: each surface seeds its records, then each stop is opened and
// photographed in light and dark at a wide and a phone width. CI uploads the files
// (fork-checks.yaml), and the pull request's body shows them.
import { existsSync } from "node:fs";

import { deployed, expect, test } from "../test";
import { SURFACES } from "./surfaces";

const WIDTHS = [1440, 390] as const;
const SCHEMES = ["light", "dark"] as const;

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
