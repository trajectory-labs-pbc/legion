// Check `one-row-every-width`: the list and the split view. From 1024 px the list and the pane
// each scroll in themselves under a header that stays, the walked row stays in view, the pane's
// scroller takes the scrolling keys, and a thread opens at its first unread reply.
import { shutDisplayMenu } from "../../../dispatch/e2e/filters";
import { inboxSearchBox } from "../../../dispatch/e2e/inbox-filter";
import { chooseView } from "../../../dispatch/e2e/inbox-view";
import { expectOpen, focusPage, main, questionBody, row } from "./page";
import { expect, test } from "./seed";

test("INB-23 from 1024 px the list scrolls under a header that stays; below, the document scrolls", async ({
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
  await expect(inboxSearchBox(page)).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  await page.setViewportSize({ height: 720, width: 1023 });
  await inbox.open();
  await row(main(page), top).hover();
  await page.mouse.wheel(0, 1000);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

test("INB-130 j past the fold keeps the selected row in view", async ({ inbox, page }) => {
  const asks = await inbox.asks(24, "Which lease expires");
  const [newest, walked] = [asks[asks.length - 1], asks[asks.length - 21]];
  await inbox.open();
  await expectOpen(page, newest);
  await focusPage(page);
  for (let step = 0; step < 20; step += 1) await page.keyboard.press("j");
  await expectOpen(page, walked);
  await expect(row(main(page), walked)).toBeInViewport();
});

test("INB-139 the pane's Question body is a focus stop that Page Down scrolls", async ({
  inbox,
  page,
}) => {
  // Many short lines: Dispatch takes a question of 1,000 characters at most.
  const lines = Array.from({ length: 60 }, (_, index) => `Window ${index + 1}.`);
  const ask = await inbox.ask("noOptions", `Which window comes first?\n\n${lines.join("\n\n")}`);
  await inbox.open({ item: ask.id });
  await expectOpen(page, ask);
  const body = questionBody(page);
  await expect(body).toHaveAttribute("tabindex", "0");
  await body.click({ position: { x: 8, y: 8 } });
  await expect(body).toBeFocused();
  expect(await body.evaluate((element) => element.scrollTop)).toBe(0);
  await page.keyboard.press("PageDown");
  await expect.poll(() => body.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
});

test("INB-185 under Oldest first, the pane opens a long thread at its first unread reply", async ({
  inbox,
  page,
}) => {
  const root = [
    "How far back does a cold start replay?",
    ...Array.from({ length: 50 }, (_, index) => `Replay note ${index + 1}.`),
  ].join("\n\n");
  const replies = ["One hour.", "Then a day.", "Unread: the whole ledger, window by window."];
  const thread = await inbox.unreadThread(root, replies);
  await inbox.open();
  await chooseView(page, "Thread order", "oldest");
  await shutDisplayMenu(page);
  await row(main(page), thread).getByRole("time").first().click();
  await expectOpen(page, thread);
  const unread = questionBody(page).getByText(replies[2]);
  await expect(unread).toBeInViewport();
  // The root's own lines are above it, out of the scroller's view.
  await expect(
    questionBody(page).getByText("Replay note 1.", { exact: true })
  ).not.toBeInViewport();
});
