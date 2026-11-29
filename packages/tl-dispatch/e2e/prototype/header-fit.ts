// FR3 and TY1 on a drawn header: the title shows whole, and each control at its right is 28 px.
import { expect, type Page } from "../test";

/** The view header's title fits its box, and its buttons and fields are at most 28 px high. */
export async function expectHeaderFits(page: Page): Promise<void> {
  const header = page.locator("[data-slot=view-header]").first();
  const width = page.viewportSize()?.width;
  const title = header.locator("h1");
  const cut = await title.evaluate((element) => element.scrollWidth > element.clientWidth);
  expect(cut, `the header's title is cut at ${width} px`).toBe(false);
  const controls = header.locator("[data-slot=button], [data-slot=input-group]");
  for (const control of await controls.all()) {
    const box = await control.boundingBox();
    if (box === null) continue;
    const name = (await control.getAttribute("aria-label")) ?? (await control.textContent());
    expect(box.height, `"${name}" in the header at ${width} px`).toBeLessThanOrEqual(28.5);
  }
}
