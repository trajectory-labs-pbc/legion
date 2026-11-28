// Check the new Inbox's failed list in a real layout: a refusal that answers its Retry hands the
// focus to the failure's title (ER4), and the title's focus ring stays inside the heading, whose
// `truncate` hides what overflows it (FO1). The test DOM does no layout, so only a browser shows
// the ring. It keeps the focused title's screenshots, light and dark (test-results, which CI
// uploads).
import { main } from "./page";
import { expect, test } from "./seed";

const SCHEMES = ["light", "dark"] as const;

test("a refusal that answers the list's Retry hands the focus to its title, whose ring shows whole", async ({
  inbox,
  page,
}, testInfo) => {
  await page.addInitScript(() =>
    window.localStorage.setItem(
      "tl-dispatch.inbox-preview",
      JSON.stringify({ state: { on: true }, version: 1 })
    )
  );
  // The asks read is refused for good; the threads read fails until the Retry asks it again.
  await page.route(/\/api\/v1\/inbox(\?.*)?$/u, (route) =>
    route.fulfill({ json: { code: "FORBIDDEN", error: "no" }, status: 403 })
  );
  let threadsDown = true;
  await page.route(/\/api\/v1\/me\/replies(\?.*)?$/u, (route) =>
    threadsDown
      ? route.fulfill({ json: { code: "INTERNAL", error: "down" }, status: 500 })
      : route.fallback()
  );
  await inbox.open();

  const failure = main(page).locator('[data-slot="error-state"]');
  const retry = failure.getByRole("button", { name: "Retry" });
  await expect(retry).toBeVisible();
  threadsDown = false;
  await retry.focus();
  await page.keyboard.press("Enter");
  const title = failure.getByText("You cannot see your inbox.");
  await expect(title).toBeFocused();

  // The ring reaches `outline-offset` plus `outline-width` past the title's box; the heading
  // around it clips anything past its own box.
  const ring = await title.evaluate((element) => {
    const style = getComputedStyle(element);
    const reach = Number.parseFloat(style.outlineOffset) + Number.parseFloat(style.outlineWidth);
    const box = element.getBoundingClientRect();
    const room = element.closest('[data-slot="heading"]')?.getBoundingClientRect();
    if (room === undefined) return { style: style.outlineStyle, clipped: ["no heading"] };
    const clipped = [
      box.left - reach < room.left ? "left" : "",
      box.right + reach > room.right ? "right" : "",
      box.top - reach < room.top ? "top" : "",
      box.bottom + reach > room.bottom ? "bottom" : "",
    ].filter((side) => side !== "");
    return { style: style.outlineStyle, clipped };
  });
  expect(ring.style).not.toBe("none");
  expect(ring.clipped).toEqual([]);

  for (const colorScheme of SCHEMES) {
    await page.emulateMedia({ colorScheme });
    await failure.screenshot({
      animations: "disabled",
      path: testInfo.outputPath(`inbox-failed-title-${colorScheme}.png`),
    });
  }
  await page.emulateMedia({ colorScheme: "light" });
});
