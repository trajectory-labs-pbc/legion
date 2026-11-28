// Check `one-row-every-width`: the list and the split view. The list scrolls in itself under a
// header that stays, at every width, and the walked row stays in view.
import { expectOpen, focusPage, inboxHeading, main, row } from "./page";
import { expect, test } from "./seed";

test("INB-23 the list scrolls under a header that stays, at every width", async ({
  inbox,
  page,
}) => {
  const asks = await inbox.asks(24, "Which shard replays");
  // Newest first: the last ask made is the top row, the first the bottom one.
  const [bottom, top] = [asks[0], asks[asks.length - 1]];
  await inbox.open();
  await row(main(page), top).hover();
  await page.mouse.wheel(0, 4000);
  await expect(row(main(page), bottom)).toBeInViewport();
  await expect(inboxHeading(page)).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  await page.setViewportSize({ height: 720, width: 1024 });
  await inbox.open();
  await row(main(page), top).hover();
  await page.mouse.wheel(0, 4000);
  await expect(row(main(page), bottom)).toBeInViewport();
  await expect(inboxHeading(page)).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("INB-130 j past the fold keeps the selected row in view", async ({ inbox, page }) => {
  const asks = await inbox.asks(24, "Which lease expires");
  const [newest, walked] = [asks[asks.length - 1], asks[asks.length - 21]];
  await inbox.open({ item: newest.id });
  await expectOpen(page, newest);
  await focusPage(page);
  for (let step = 0; step < 20; step += 1) await page.keyboard.press("j");
  await expectOpen(page, walked);
  await expect(row(main(page), walked)).toBeInViewport();
});
