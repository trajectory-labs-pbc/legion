// FR3 and TY1 on a drawn header: the title, or a record's way back, shows whole, each control at
// its right is 28 px, and an empty field's placeholder fits its box.
import { expect, type Page } from "../test";

/**
 * The view header's title fits its box, its buttons and fields are at most 28 px high, and the
 * placeholder of each empty field in it shows whole. A record page's header holds a breadcrumb in
 * place of a title: each step back it shows is whole, where the record's own name may be cut.
 */
export async function expectHeaderFits(page: Page): Promise<void> {
  const view = page.locator("[data-slot=view-header]");
  const isView = (await view.count()) > 0;
  const header = isView ? view.first() : page.locator("[data-slot=record-header]").first();
  await expect(header, "the page draws a view or a record header").toBeVisible();
  const width = page.viewportSize()?.width;
  if (isView) {
    const title = header.locator("h1");
    const cut = await title.evaluate((element) => element.scrollWidth > element.clientWidth);
    expect(cut, `the header's title is cut at ${width} px`).toBe(false);
  } else {
    for (const step of await header.locator("[data-slot=breadcrumb-link]").all()) {
      if (!(await step.isVisible())) continue;
      const cut = await step.evaluate((element) => element.scrollWidth > element.clientWidth);
      const name = await step.textContent();
      expect(cut, `the breadcrumb's "${name}" is cut at ${width} px`).toBe(false);
    }
  }
  const controls = header.locator("[data-slot=button], [data-slot=input-group]");
  for (const control of await controls.all()) {
    const box = await control.boundingBox();
    if (box === null) continue;
    const name = (await control.getAttribute("aria-label")) ?? (await control.textContent());
    expect(box.height, `"${name}" in the header at ${width} px`).toBeLessThanOrEqual(28.5);
  }
  for (const field of await header.locator("input[placeholder]").all()) {
    if (!(await field.isVisible())) continue;
    // The placeholder's drawn width, in the field's own font, against the room inside its padding.
    const fit = await field.evaluate((input: HTMLInputElement) => {
      const style = getComputedStyle(input);
      const context = document.createElement("canvas").getContext("2d");
      if (context === null || input.value !== "") return undefined;
      context.font = style.font;
      const room =
        input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      return { text: context.measureText(input.placeholder).width, room };
    });
    if (fit === undefined) continue;
    const name = await field.getAttribute("aria-label");
    expect(fit.text, `"${name}"'s placeholder at ${width} px`).toBeLessThanOrEqual(fit.room);
  }
}
