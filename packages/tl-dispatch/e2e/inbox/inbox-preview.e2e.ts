// Check the Inbox page's preview: upstream's Inbox until the New Inbox flag is turned on
// in the Flags dialog (the palette's Flags), the new Inbox at once and after a reload, and
// upstream's again once the flag is off (the account menu's Flags, by keyboard). Upstream's Inbox
// is the one that draws a row with its select checkbox (page.ts's `row`). The test also keeps the
// new list's and the dialog's screenshots, light and dark, at each width the pull request's design
// review reads (test-results, which CI uploads). A second test runs the new list's keys at two
// widths, beside the reading pane and without it, and a third reads a row in the list's place
// below 1024 px. Others drive the header's Filter, chips and Display, the row's copy keys and
// their toast, the row's write keys and their toasts, and the selection bar.
import type { Locator, Page, TestInfo } from "@playwright/test";

import { ACCOUNT } from "../flows";
import { main, row, turnOnNewInbox } from "./page";
import { expect, test } from "./seed";

const WIDTHS = [1440, 1024, 900, 390] as const;
const SCHEMES = ["light", "dark"] as const;

/** Light and dark screenshots of the page as it is, for the pull request's review. */
async function keep(page: Page, testInfo: TestInfo, name: string) {
  for (const colorScheme of SCHEMES) {
    await page.emulateMedia({ colorScheme });
    await page.screenshot({
      animations: "disabled",
      path: testInfo.outputPath(`${name}-${colorScheme}.png`),
    });
  }
  await page.emulateMedia({ colorScheme: "light" });
}

const newView = (page: Page) => page.getByRole("navigation", { name: "Inbox views" });

/** The palette's Actions, after typing `words` into its search. */
async function paletteActions(page: Page, words: string) {
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Search" });
  await page.getByRole("combobox", { name: "Search" }).fill(words);
  return dialog.getByRole("group", { name: "Actions" });
}

const flagsDialog = (page: Page) => page.getByRole("dialog", { name: "Flags" });
const newInboxSwitch = (page: Page) => flagsDialog(page).getByRole("switch", { name: "New Inbox" });

/** Runs `option` with the keyboard: arrows down to it, then Enter. */
async function runWithKeys(page: Page, option: Locator) {
  const input = page.getByRole("combobox", { name: "Search" });
  const id = await option.getAttribute("id");
  expect(id).not.toBeNull();
  for (let step = 0; step < 40; step += 1) {
    if ((await input.getAttribute("aria-activedescendant")) === id) break;
    await input.press("ArrowDown");
  }
  await expect(input).toHaveAttribute("aria-activedescendant", id as string);
  await input.press("Enter");
}

test("the New Inbox flag turns the new Inbox on, which stays after a reload, and off again", async ({
  inbox,
  page,
}, testInfo) => {
  // Older rows first, so the list runs past the fold and the rows named below are its newest.
  // With the three below, "Needs you" holds 52 rows: one page of 50, and Show more for the rest.
  await inbox.asks(49, "Which shard replays the ledger");
  const release = await inbox.ask("withOptions", "Which release path for the train?");
  // Its question is markdown, which the new row reads as plain words.
  await inbox.askTitled("noOptions", "Migration notes", "Who reviews the **migration** notes?");
  const later = await inbox.ask("oneChoice", "Where does the canary run first?");
  await inbox.snooze(later.id);
  await inbox.unreadThread("Is the retry fix in?", ["Looking now.", "Done: the retry is in."]);
  // A deployed Inbox often lists a pending credential request above the list.
  const credential = await inbox.credentialRequest("DEPLOY_KEY");

  await inbox.open();
  await expect(row(main(page), release)).toBeVisible();
  await expect(newView(page)).toHaveCount(0);

  const actions = await paletteActions(page, "flags");
  await runWithKeys(page, actions.getByRole("option", { exact: true, name: "Flags" }));
  await expect(newInboxSwitch(page)).toHaveAttribute("aria-checked", "false");
  await keep(page, testInfo, "flags-dialog-1440");
  await newInboxSwitch(page).click();
  await expect(newInboxSwitch(page)).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await expect(flagsDialog(page)).toHaveCount(0);
  await expect(newView(page)).toBeVisible();
  await expect(row(main(page), release)).toHaveCount(0);
  await expect(page.getByText(release.text).first()).toBeVisible();
  await expect(
    main(page)
      .getByText(/Who reviews the migration notes\?$/)
      .first()
  ).toBeVisible();
  await expect(main(page).getByText(/\*\*migration\*\*/)).toHaveCount(0);
  // From 1024 px the first row is selected at once, and a click shows another in the reading pane.
  const pane = page.getByRole("complementary", { name: "Reading pane" });
  await expect(main(page).locator('[aria-current="true"]')).toHaveCount(1);
  const migration = main(page).getByRole("button", { name: /Migration notes/ });
  await migration.click();
  await expect(migration).toHaveAttribute("aria-current", "true");
  await expect(pane.getByText(/Who reviews the migration notes\?/).first()).toBeVisible();
  if (credential)
    await expect(
      main(page)
        .getByText(/DEPLOY_KEY/)
        .first()
    ).toBeVisible();
  // The app's sidebar stays beside the new Inbox and takes the pointer, here and in a wide window.
  for (const size of [
    { height: 900, width: 1440 },
    { height: 1500, width: 2620 },
  ]) {
    await page.setViewportSize(size);
    const sidebar = page.getByRole("complementary", { name: "Navigation" });
    await expect(sidebar.getByRole("link", { name: /^Agents/ })).toBeVisible();
    await sidebar.getByRole("link", { name: /^Agents/ }).click({ trial: true });
    await expect(pane).toBeVisible();
    await main(page)
      .getByRole("button", { name: /Which release path/ })
      .click();
    await expect(pane.getByText(/Which release path for the train\?/).first()).toBeVisible();
    await migration.click();
  }
  await page.setViewportSize({ height: 900, width: 1440 });

  await page.reload();
  await expect(newView(page)).toBeVisible();

  // From 1024 px the list scrolls in itself under the header, which stays; the page does not.
  const fold = main(page).getByRole("button", { name: /^Later/ });
  // The row's click area covers its words, so the pointer goes to the row.
  await main(page).locator('[data-slot="list-row"]').filter({ hasText: release.text }).hover();
  await page.mouse.wheel(0, 4000);
  await expect(fold).toBeInViewport();
  await expect(newView(page)).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  // The stuck header covers the rows scrolled under it, their avatars too. The headers passed
  // stack at the list's top, so the one drawn there is the last passed.
  const uncovered = await main(page)
    .locator('[data-slot="group-header"]')
    .first()
    .evaluate((first) => {
      const top = first.getBoundingClientRect();
      const header = document
        .elementFromPoint(top.left + top.width / 2, top.top + top.height / 2)
        ?.closest('[data-slot="group-header"]');
      if (!header) return ["no header at the list's top"];
      const box = header.getBoundingClientRect();
      const misses: string[] = [];
      for (let x = box.left + 2; x < box.right; x += 8) {
        for (const y of [box.top + 2, box.top + box.height / 2, box.bottom - 2]) {
          if (!header.contains(document.elementFromPoint(x, y))) misses.push(`${x},${y}`);
        }
      }
      return misses;
    });
  expect(uncovered).toEqual([]);

  // Later starts folded; the pointer and the keyboard each open and close it.
  await expect(fold).toHaveAttribute("aria-expanded", "false");
  await fold.click();
  await expect(main(page).getByText(later.text).first()).toBeVisible();
  await fold.press("Enter");
  await expect(fold).toHaveAttribute("aria-expanded", "false");

  // The screenshots show the list's top at rest: no focus ring, and no colour mid-transition.
  await fold.blur();
  await page.mouse.wheel(0, -4000);
  const inPlace = page.getByRole("region", { name: "Reading pane" });
  for (const width of WIDTHS) {
    await page.setViewportSize({ height: 900, width });
    // The row clicked above is the reader's, so at 900 px it is read in the list's place, and
    // its way back brings the list, which stays at 390 px.
    if (width === 900) {
      await inPlace.getByRole("button", { name: "Back to the Inbox list" }).click();
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    }
    if (width < 1024) await expect(inPlace).toHaveCount(0);
    await keep(page, testInfo, `inbox-preview-${width}`);
  }
  // Later open, under the pointer: the band's hover, the snoozed row, and above it the end of
  // "Needs you" with its Show more.
  await page.setViewportSize({ height: 900, width: 1440 });
  await fold.click();
  // The row, not its words: a title's truncating box would scroll sideways to show them.
  await main(page)
    .locator('[data-slot="list-row"]')
    .filter({ hasText: later.text })
    .scrollIntoViewIfNeeded();
  await expect(
    main(page).getByRole("button", { name: "Show 2 more in Needs you" })
  ).toBeInViewport();
  await fold.hover();
  await keep(page, testInfo, "inbox-preview-later-open-1440");
  await fold.click();

  // The account menu's Flags, then the switch by keyboard: Tab to it and Space.
  const account = page.getByRole("button", ACCOUNT);
  await account.click();
  await page.getByRole("menuitem", { name: "Flags" }).click();
  await expect(flagsDialog(page)).toBeVisible();
  for (let step = 0; step < 10; step += 1) {
    if (await newInboxSwitch(page).evaluate((node) => node === document.activeElement)) break;
    await page.keyboard.press("Tab");
  }
  await expect(newInboxSwitch(page)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(newInboxSwitch(page)).toHaveAttribute("aria-checked", "false");
  await page.keyboard.press("Escape");
  await expect(flagsDialog(page)).toHaveCount(0);
  // Focus goes back to the account button the menu was opened from.
  await expect(account).toBeFocused();
  await expect(row(main(page), release)).toBeVisible();
  await expect(newView(page)).toHaveCount(0);
});

test("the new Inbox's j, k and arrows move the pane's row from 1024 px, and the focus under it", async ({
  inbox,
  page,
}, testInfo) => {
  // Older rows first, enough to scroll the list; then three rows of "Needs you", the newest first.
  await inbox.asks(30, "Which shard replays the ledger");
  await inbox.ask("withOptions", "Which region takes the first wave?");
  await inbox.ask("withOptions", "Which runner builds the image?");
  await inbox.ask("withOptions", "Which week freezes the branch?");
  await turnOnNewInbox(page);
  await page.setViewportSize({ height: 900, width: 1440 });
  await inbox.open();
  await expect(newView(page)).toBeVisible();
  const rowNamed = (words: RegExp) => main(page).getByRole("button", { name: words });
  const week = rowNamed(/Which week freezes the branch/);
  const runner = rowNamed(/Which runner builds the image/);
  const region = rowNamed(/Which region takes the first wave/);
  await expect(week).toHaveAttribute("aria-current", "true");

  // Beside the pane, j and k move the pane's row and its address, and the focus stays put.
  await page.keyboard.press("j");
  await expect(runner).toHaveAttribute("aria-current", "true");
  await expect(page).toHaveURL(/[?&]item=/);
  const atRunner = page.url();
  await expect(runner).not.toBeFocused();
  await page.keyboard.press("j");
  await expect(region).toHaveAttribute("aria-current", "true");
  await expect(page).not.toHaveURL(atRunner);
  await page.keyboard.press("k");
  await expect(runner).toHaveAttribute("aria-current", "true");
  // The arrows move it while the focus is in the list.
  await runner.focus();
  await page.keyboard.press("ArrowUp");
  await expect(week).toHaveAttribute("aria-current", "true");
  await expect(runner).toBeFocused();

  // Down past the fold and back up: the row k scrolls up to stops below the stuck group header.
  for (let step = 0; step < 25; step += 1) await page.keyboard.press("j");
  await expect(main(page).locator('[aria-current="true"]')).toHaveText(
    /Which shard replays the ledger/
  );
  await expect(week).not.toBeInViewport();
  for (let step = 0; step < 24; step += 1) await page.keyboard.press("k");
  await expect(runner).toHaveAttribute("aria-current", "true");
  const header = main(page).locator('[data-slot="group-header"]').first();
  const headerBottom = await header.evaluate((node) => node.getBoundingClientRect().bottom);
  const rowTop = await runner.evaluate((node) => node.getBoundingClientRect().top);
  expect(rowTop).toBeGreaterThanOrEqual(headerBottom - 1);
  await keep(page, testInfo, "list-keys-1440");

  // Under 1024 px the pane goes and its row stays open in the list's place; once Escape brings
  // the list back, j moves the focus to a row instead (the unit tests hold the rest of that case).
  await page.setViewportSize({ height: 900, width: 900 });
  await expect(page.getByRole("complementary", { name: "Reading pane" })).toHaveCount(0);
  const inPlace = page.getByRole("region", { name: "Reading pane" });
  await expect(inPlace).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(inPlace).toHaveCount(0);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("j");
  await expect(main(page).locator('[data-slot="list-row-content"]').first()).toBeFocused();
  await keep(page, testInfo, "list-keys-900");
});

test("below 1024 px a row is read in the list's place, under a way back to it, and j and k move to the next row", async ({
  inbox,
  page,
}, testInfo) => {
  await inbox.ask("withOptions", "Which region takes the first wave?");
  await inbox.ask("withOptions", "Which runner builds the image?");
  await turnOnNewInbox(page);
  const inPlace = page.getByRole("region", { name: "Reading pane" });
  const rowOf = (text: RegExp) =>
    main(page).locator('[data-slot="list-row-content"]').filter({ hasText: text });
  const runner = () => rowOf(/Which runner builds the image/);
  const region = () => rowOf(/Which region takes the first wave/);
  const back = inPlace.getByRole("button", { name: "Back to the Inbox list" });

  // A phone: the row takes the list's place, and the address names it.
  await page.setViewportSize({ height: 844, width: 390 });
  await inbox.open();
  await expect(newView(page)).toBeVisible();
  await expect(inPlace).toHaveCount(0);
  await runner().click();
  await expect(inPlace).toBeVisible();
  await expect(inPlace.getByText(/Which runner builds the image\?/).first()).toBeVisible();
  await expect(runner()).toBeHidden();
  await expect(page).toHaveURL(/[?&]item=/);
  await keep(page, testInfo, "in-place-390");
  await back.click();
  await expect(inPlace).toHaveCount(0);
  await expect(page).not.toHaveURL(/[?&]item=/);
  await expect(runner()).toBeFocused();

  // The browser's Back brings the list back too: opening the row was a history entry.
  await runner().click();
  await expect(inPlace).toBeVisible();
  await page.goBack();
  await expect(inPlace).toHaveCount(0);
  await expect(runner()).toBeVisible();

  // Enter opens the focused row, and the focus rests on its scroller; under a mouse the way back
  // keeps its own 28 px. j moves to the next row there, and Escape brings the list back on it
  // (LR3); the bar's Next and Previous move by pointer.
  await page.setViewportSize({ height: 900, width: 900 });
  await runner().focus();
  await page.keyboard.press("Enter");
  await expect(inPlace).toBeVisible();
  await expect(inPlace.getByTestId("inbox-pane-scroller")).toBeFocused();
  expect((await back.boundingBox())?.height).toBe(28);
  await keep(page, testInfo, "in-place-900");
  await page.keyboard.press("j");
  await expect(inPlace.getByText(/Which region takes the first wave\?/).first()).toBeVisible();
  await page.keyboard.press("k");
  await expect(inPlace.getByText(/Which runner builds the image\?/).first()).toBeVisible();
  await inPlace.getByRole("button", { name: "Next row" }).click();
  await expect(inPlace.getByText(/Which region takes the first wave\?/).first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(inPlace).toHaveCount(0);
  await expect(region()).toBeFocused();

  // A row open beside the list stays beside it down to 1024 px, and in the list's place below
  // (INB-311).
  await page.setViewportSize({ height: 900, width: 1440 });
  await runner().click();
  await expect(page.getByRole("complementary", { name: "Reading pane" })).toBeVisible();
  await page.setViewportSize({ height: 900, width: 1100 });
  await expect(page.getByRole("complementary", { name: "Reading pane" })).toBeVisible();
  await expect(inPlace).toHaveCount(0);
  await page.setViewportSize({ height: 900, width: 900 });
  await expect(inPlace).toBeVisible();
  await expect(inPlace.getByText(/Which runner builds the image\?/).first()).toBeVisible();
  // Widened again, the open row shows in the pane beside the list.
  await page.setViewportSize({ height: 900, width: 1440 });
  await expect(
    page
      .getByRole("complementary", { name: "Reading pane" })
      .getByText(/Which runner builds the image\?/)
      .first()
  ).toBeVisible();
});

test("INB-304 below 1024 px the browser's Back brings the list back with the row last read in view and focused", async ({
  inbox,
  page,
}) => {
  await inbox.asks(30, "Which shard replays the ledger");
  await turnOnNewInbox(page);
  await page.setViewportSize({ height: 844, width: 390 });
  await inbox.open();
  const far = main(page).locator('[data-slot="list-row-content"]').nth(25);
  await far.scrollIntoViewIfNeeded();
  await far.click();
  const inPlace = page.getByRole("region", { name: "Reading pane" });
  await expect(inPlace).toBeVisible();
  await page.goBack();
  await expect(inPlace).toHaveCount(0);
  await expect(far).toBeFocused();
  await expect(far).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

test("INB-135 from 1024 px the line between the list and the pane moves by keys and by a drag, the list keeps 300 px, and the browser keeps the share", async ({
  inbox,
  page,
}, testInfo) => {
  await inbox.ask("withOptions", "Which region takes the first wave?");
  await inbox.ask("withOptions", "Which runner builds the image?");
  await turnOnNewInbox(page);
  await page.setViewportSize({ height: 900, width: 1440 });
  await inbox.open();
  const line = page.getByRole("separator", { name: "Resize the reading pane" });
  await expect(line).toHaveAttribute("aria-valuenow", "60");
  await expect(line).toHaveAttribute("aria-controls", "inbox-pane");

  await line.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(line).toHaveAttribute("aria-valuenow", "62");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(line).toHaveAttribute("aria-valuenow", "58");
  await page.keyboard.press("Enter");
  await expect(line).toHaveAttribute("aria-valuenow", "60");
  await keep(page, testInfo, "divider-focused-1440");

  // Dragged to the window's left edge, the line stops where the list keeps its 300 px, and the
  // share kept is the one drawn there.
  const list = main(page).locator('[data-slot="split-view"] > :first-child');
  const grid = main(page).locator('[data-slot="split-view"]');
  const widthOf = (part: typeof list) =>
    part.evaluate((node) => node.getBoundingClientRect().width);
  const box = await line.boundingBox();
  if (box === null) throw new Error("the line has no box");
  const middle = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 2, middle);
  await page.mouse.down();
  await page.mouse.move(0, middle, { steps: 10 });
  await page.mouse.up();
  const listWidth = await widthOf(list);
  expect(Math.abs(listWidth - 300)).toBeLessThanOrEqual(1);
  const drawn = String(Math.round((1 - listWidth / (await widthOf(grid))) * 100));
  await expect(line).toHaveAttribute("aria-valuenow", drawn);
  await page.reload();
  await expect(line).toHaveAttribute("aria-valuenow", drawn);
  await line.dblclick();
  await expect(line).toHaveAttribute("aria-valuenow", "60");

  // A share kept at 80 % from a wider window: the list still keeps its 300 px.
  const reader = await inbox.reader();
  await page.evaluate(
    (key) => window.localStorage.setItem(key, "0.8"),
    `dispatch.inbox.pane-width:${reader}`
  );
  await page.reload();
  await expect(line).toHaveAttribute("aria-valuenow", "80");
  expect(await widthOf(list)).toBeGreaterThanOrEqual(299.5);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.mouse.move(1300, 450);
  await keep(page, testInfo, "divider-80-1440");
  await line.dblclick();
  await expect(line).toHaveAttribute("aria-valuenow", "60");
});

test("INB-319 below 1024 px a row the agent withdraws while it is read in the list's place brings the list back with the line, until the next key", async ({
  inbox,
  page,
}, testInfo) => {
  const withdrawn = await inbox.ask("withOptions", "Which region takes the first wave?");
  await inbox.ask("withOptions", "Which runner builds the image?");
  await turnOnNewInbox(page);
  await page.setViewportSize({ height: 844, width: 390 });
  await inbox.open();
  await main(page)
    .locator('[data-slot="list-row-content"]')
    .filter({ hasText: /Which region takes the first wave/ })
    .click();
  const inPlace = page.getByRole("region", { name: "Reading pane" });
  await expect(inPlace).toBeVisible();
  await inbox.retract(withdrawn.id);
  await expect(inPlace).toHaveCount(0);
  const said = page.locator("[data-inbox-row-left]");
  await expect(said).toHaveText("This item left your Inbox.");
  await expect(said).toHaveAttribute("role", "status");
  await expect(main(page).getByText(/Which region takes the first wave/)).toHaveCount(0);
  await keep(page, testInfo, "row-left-390");
  await page.keyboard.press("j");
  await expect(said).toHaveText("");
});

test("INB-67 INB-123 INB-124 / moves the focus to the header's search box, typing narrows the list, and Escape clears it, then goes back to the row", async ({
  inbox,
  page,
}, testInfo) => {
  await inbox.ask("withOptions", "Which region takes the first wave?");
  await inbox.ask("withOptions", "Which runner builds the image?");
  await turnOnNewInbox(page);
  await page.setViewportSize({ height: 900, width: 1440 });
  await inbox.open();
  const rows = main(page).locator('[data-slot="list-row-content"]');
  await expect(rows).toHaveCount(2);
  const box = page.getByRole("searchbox", { name: "Search asks" });
  await page.keyboard.press("/");
  await expect(box).toBeFocused();
  await page.keyboard.type("region");
  await expect(rows).toHaveCount(1);
  await expect(page).toHaveURL(/[?&]q=region/);
  await keep(page, testInfo, "search-typed-1440");
  await page.keyboard.press("Escape");
  await expect(box).toHaveValue("");
  await expect(box).toBeFocused();
  await expect(rows).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(rows.filter({ hasText: /Which region takes the first wave/ })).toBeFocused();
  // The box keeps the focus while the window crosses 768 px.
  await box.click();
  await page.setViewportSize({ height: 844, width: 390 });
  await expect(box).toBeFocused();
  // On a phone the box takes a full-width line of its own, under the header's tabs.
  const tabs = await newView(page).boundingBox();
  const line = await box.boundingBox();
  expect(tabs !== null && line !== null && line.y >= tabs.y + tabs.height).toBe(true);
  expect(line !== null && line.width > 300).toBe(true);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await keep(page, testInfo, "search-390");
  await box.click();
  await page.keyboard.type("region");
  await expect(rows).toHaveCount(1);
  await keep(page, testInfo, "search-typed-390");
});

test("INB-74 INB-83 INB-87 the header's Filter, its chip, Display and Clear filters, by pointer and by keys", async ({
  inbox,
  page,
}, testInfo) => {
  await inbox.ask("withOptions", "Which region takes the first wave?");
  await inbox.ask("withOptions", "Which runner builds the image?");
  await turnOnNewInbox(page);
  await page.setViewportSize({ height: 900, width: 1440 });
  await inbox.open();
  const rows = main(page).locator('[data-slot="list-row-content"]');
  await expect(rows).toHaveCount(2);
  const menus = page.getByRole("menu");
  await page.getByRole("button", { exact: true, name: "Filter" }).click();
  await expect(page.getByRole("searchbox", { name: "Search fields" })).toBeFocused();
  await keep(page, testInfo, "filter-1440");
  await page.getByRole("menuitem", { name: "Type" }).click();
  const value = page.getByRole("menuitemcheckbox", { name: /, 2 rows$/ });
  await expect(value).toBeVisible();
  await keep(page, testInfo, "filter-values-1440");
  await value.click();
  await expect(page).toHaveURL(/[?&]type=/);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(menus).toHaveCount(0);
  const chip = page.getByRole("button", { name: /^Remove the filter Type/ });
  await expect(chip).toBeVisible();
  await expect(rows).toHaveCount(2);
  await keep(page, testInfo, "chips-1440");
  await page.setViewportSize({ height: 844, width: 390 });
  await expect(chip).toBeVisible();
  await keep(page, testInfo, "chips-390");
  await page.setViewportSize({ height: 900, width: 1440 });
  // The pointer leaves the menus' place, where a hover would open a submenu that Escape closes alone.
  await page.mouse.move(1, 899);
  await page.keyboard.press("Shift+V");
  await expect(page.getByRole("menuitem", { name: /^Sort by/ })).toBeVisible();
  await keep(page, testInfo, "display-1440");
  await page.keyboard.press("Escape");
  await expect(menus).toHaveCount(0);
  // Opened by a key from a row, Filter gives the focus back to that row.
  const first = rows.first();
  await first.click();
  await first.focus();
  await page.mouse.move(1, 899);
  await page.keyboard.press("f");
  await expect(page.getByRole("searchbox", { name: "Search fields" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menus).toHaveCount(0);
  await expect(first).toBeFocused();
  await page.keyboard.press("Alt+Shift+F");
  await expect(chip).toHaveCount(0);
  await expect(page).not.toHaveURL(/[?&]type=/);
  // Below 1024 px the open row takes the header's place; a picker open then is closed when the
  // header comes back.
  await page.getByRole("button", { exact: true, name: "Filter" }).click();
  await expect(menus).toHaveCount(1);
  await page.setViewportSize({ height: 900, width: 900 });
  await expect(page.getByRole("heading", { name: "Inbox" })).toHaveCount(0);
  await page.getByRole("button", { name: "Back to the Inbox list" }).click();
  await expect(page.getByRole("button", { exact: true, name: "Filter" })).toBeVisible();
  await expect(menus).toHaveCount(0);
});

test("the row's copy keys copy its issue key and its reference, each with the copy toast", async ({
  inbox,
  page,
}, testInfo) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await inbox.ask("withOptions", "Which region takes the first wave?");
  await turnOnNewInbox(page);
  await page.setViewportSize({ height: 900, width: 1440 });
  await inbox.open();
  const first = main(page).locator('[data-slot="list-row-content"]').first();
  await first.focus();
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
  const toast = page.locator('[data-slot="toast"]');

  await page.keyboard.press("Shift+Y");
  // A seeded project's key holds digits (`I37F874CAE-1`).
  await expect.poll(clipboard).toMatch(/^[A-Z][A-Z0-9]*-\d+$/);
  const key = await clipboard();
  await expect(toast).toHaveText(`Copied ${key}`);
  await keep(page, testInfo, "copy-key-1440");

  await page.keyboard.press("Control+Shift+Comma");
  await expect.poll(clipboard).toMatch(new RegExp(`^dispatch://${key}/ask/[0-9a-f-]+$`));
  await expect(toast.last()).toHaveText("Copied reference");

  // The copy toast has no action, so it closes after 5 seconds.
  await expect(toast).toHaveCount(0, { timeout: 7000 });
  await page.setViewportSize({ height: 844, width: 390 });
  // With no pane beside the list, y on a focused ask also opens it in the list's place.
  await first.focus();
  await page.keyboard.press("y");
  await expect(toast).toHaveText("Copied reference");
  await expect(page.getByRole("region", { name: "Reading pane" })).toBeVisible();
  await keep(page, testInfo, "copy-reference-390");
});

test("the row's write keys dismiss a thread with Undo, show a refusal with Retry, and bring a snoozed ask back", async ({
  inbox,
  page,
}, testInfo) => {
  const thread = await inbox.unreadThread("Rollout notes for the first wave", [
    "The canary is green.",
    "The second region is next.",
  ]);
  // An open ask keeps a row in the list and in the pane once the thread leaves.
  await inbox.ask("withOptions", "Which region takes the first wave?");
  const later = await inbox.ask("oneChoice", "Where does the second wave run?");
  await inbox.snooze(later.id);
  await turnOnNewInbox(page);
  await page.setViewportSize({ height: 900, width: 1440 });
  await inbox.open();
  const listRow = (text: string) =>
    main(page).locator('[data-slot="list-row"]').filter({ hasText: text });
  const fold = main(page).getByRole("button", { name: /^Later/ });
  const toast = page.locator('[data-slot="toast"]');
  const dismissPath = "**/api/v1/me/inbox/dismiss";

  // From 1024 px the keys act on the row the pane shows.
  await listRow(thread.text).click();
  await page.keyboard.press("e");
  await expect(toast).toContainText("Dismissed");
  await expect(listRow(thread.text)).toHaveCount(0);
  await keep(page, testInfo, "dismissed-1440");
  await page.keyboard.press("Shift+Z");
  await expect(listRow(thread.text)).toHaveCount(1);
  await expect(toast).toHaveCount(0, { timeout: 10_000 });

  // A refusal shows its note's first line with Retry, and the row stays.
  await page.route(dismissPath, (route) =>
    route.fulfill({ json: { code: "FORBIDDEN", error: "not yours" }, status: 403 })
  );
  await listRow(thread.text).click();
  await page.keyboard.press("Backspace");
  await expect(toast).toContainText("Could not dismiss 1 thread");
  // Base UI hides a failure's toast from the accessibility tree until it has the focus, so the
  // button is found by its text.
  await expect(toast.locator("button", { hasText: "Retry" })).toBeVisible();
  await expect(listRow(thread.text)).toHaveCount(1);
  await keep(page, testInfo, "dismiss-refused-1440");
  await page.unroute(dismissPath);
  await expect(toast).toHaveCount(0, { timeout: 10_000 });

  // Shift+H brings a snoozed ask back, and h then moves the focus to the Snooze of its head.
  await fold.click();
  await listRow(later.text).click();
  await page.keyboard.press("Shift+H");
  await expect(toast).toContainText("Un-snoozed");
  await keep(page, testInfo, "unsnoozed-1440");
  await listRow(later.text).click();
  await page.keyboard.press("h");
  await expect(page.locator("[data-inbox-snooze]")).toBeFocused();
});

test("INB-99 INB-97 INB-103 INB-114 INB-121 INB-122 marks by pointer and by keys show the selection bar, whose keys act on the marked rows", async ({
  inbox,
  page,
}, testInfo) => {
  const first = await inbox.unreadThread("Rollout notes for the first wave", [
    "The canary is green.",
  ]);
  const second = await inbox.unreadThread("Rollback plan for the second region", [
    "The plan is in the doc.",
  ]);
  const ask = await inbox.ask("withOptions", "Which region takes the first wave?");
  await turnOnNewInbox(page);
  await page.setViewportSize({ height: 900, width: 1440 });
  await inbox.open();
  const listRow = (text: string) =>
    main(page).locator('[data-slot="list-row"]').filter({ hasText: text });
  const rowButton = (text: string) => listRow(text).locator('[data-slot="list-row-content"]');
  const bar = main(page).locator('[data-slot="selection-bar"]');
  // A row's box takes the place of its leading icon while the pointer is on that part (LR6).
  const pointAtBox = (text: string) =>
    listRow(text).locator('[data-slot="list-row-select"]').locator("..").hover();

  // A row's box marks it by pointer, and x marks the row the pane shows.
  await pointAtBox(ask.text);
  await listRow(ask.text).getByRole("checkbox").click();
  await expect(bar).toHaveAttribute("aria-label", "1 selected");
  await rowButton(first.text).click();
  await page.keyboard.press("x");
  await expect(bar).toHaveAttribute("aria-label", "2 selected");
  await listRow(second.text).getByRole("checkbox").click();
  await expect(bar).toHaveAttribute("aria-label", "3 selected");
  await keep(page, testInfo, "selection-1440");

  // h focuses the bar's Snooze, whose menu holds the presets; Escape closes the menu only, and
  // then, past Snooze's tooltip, goes back to the row h was pressed on.
  await rowButton(first.text).click();
  await page.keyboard.press("h");
  await expect(bar.getByRole("button", { name: "Snooze" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await keep(page, testInfo, "selection-snooze-1440");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(bar).toHaveAttribute("aria-label", "3 selected");
  // Back on Snooze, its key's tooltip opens, and Escape closes it first, as each tooltip's does.
  const tooltip = page.locator('[data-slot="tooltip-content"]');
  await expect(tooltip).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tooltip).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(rowButton(first.text)).toBeFocused();

  // e dismisses the marked threads in one press, and the marks clear.
  await page.keyboard.press("e");
  await expect(listRow(first.text)).toHaveCount(0);
  await expect(listRow(second.text)).toHaveCount(0);
  await expect(bar).toHaveCount(0);

  // Its one toast counts the threads Dispatch took, and Shift+Z sends them back, unmarked.
  const toast = page.locator('[data-slot="toast"]');
  await expect(toast).toContainText("Dismissed 2");
  await keep(page, testInfo, "selection-undo-1440");
  await page.keyboard.press("Shift+Z");
  await expect(listRow(first.text)).toHaveCount(1);
  await expect(listRow(second.text)).toHaveCount(1);
  await expect(bar).toHaveCount(0);

  // The bar at a phone's width; Escape with no row focused clears the marks.
  await page.setViewportSize({ height: 844, width: 390 });
  await pointAtBox(ask.text);
  await listRow(ask.text).getByRole("checkbox").click();
  await expect(bar).toHaveAttribute("aria-label", "1 selected");
  await keep(page, testInfo, "selection-390");
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Escape");
  await expect(bar).toHaveCount(0);
});

test("INB-312 at every width a press 10 px off a row's box marks the row and a second press unmarks it; below 1024 px it opens nothing", async ({
  inbox,
  page,
}) => {
  const thread = await inbox.unreadThread("Rollout notes for the first wave", [
    "The canary is green.",
  ]);
  await turnOnNewInbox(page);
  await page.setViewportSize({ height: 900, width: 1440 });
  await inbox.open();
  const listRow = main(page).locator('[data-slot="list-row"]').filter({ hasText: thread.text });
  const checkbox = listRow.getByRole("checkbox");
  const bar = main(page).locator('[data-slot="selection-bar"]');
  const inPlace = page.getByRole("region", { name: "Reading pane" });
  for (const width of WIDTHS) {
    await page.setViewportSize({ height: 900, width });
    // The box shows while the pointer is on the row's leading part (LR6).
    await listRow.locator('[data-slot="list-row-select"]').locator("..").hover();
    const box = await checkbox.boundingBox();
    if (box === null) throw new Error(`no box at ${width} px`);
    // Inside the 24 px square on the box's centre (PT2), outside the 16 px box itself.
    const x = box.x + box.width / 2 + 10;
    const y = box.y + box.height / 2 + 10;
    await page.mouse.click(x, y);
    await expect(checkbox).toHaveAttribute("aria-checked", "true");
    await expect(bar).toHaveAttribute("aria-label", "1 selected");
    if (width < 1024) await expect(inPlace).toHaveCount(0);
    await page.mouse.click(x, y);
    await expect(checkbox).toHaveAttribute("aria-checked", "false");
    await expect(bar).toHaveCount(0);
  }
});
