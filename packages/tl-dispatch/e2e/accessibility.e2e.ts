// The axe run: each region the fork draws, in light and in dark, read by axe at WCAG 2.0 and 2.1
// level A and AA, the tags upstream's accessibility.e2e.ts reads its pages at. A row fails on any
// serious or critical finding, and accepts none. Each scan leaves out upstream's views inside the
// region: each component of the seam draws inside a `data-upstream-view` mark, and upstream's own
// axe run reads those. Fork elements passed into a marked component sit in a `data-fork-view`
// mark inside it, which the scan reads again. No scan and no width read runs with an upstream
// dialog or overlay open: the new-version banner shows only after a new deploy, the chord
// indicator only mid-chord, and a reference preview opens only on hover, keyboard focus or a caret
// in an editor's link: no step points at a reference or puts a caret in one, and the Tab walk
// gives the focus after both scans. The run seeds, so it is local only: the deployed mode leaves
// this file out (modes.ts).
//
// Beside it, with the same scope: a Tab walk over each region, in light and in dark, that goes
// round the page back to its first stop and finds FO1's outline at every stop in the region; and
// the pages the fork draws, at 390, 768 and 1440 px, each fits the window, and no box in it scrolls
// or clips content wider than itself, as `wideBoxes` reads it (FR4). The walk reads the marks as
// the scan does: an element is upstream's when its nearest mark is a `data-upstream-view` one, and
// the fork's under a nearer `data-fork-view` mark or under none. The width check reads each page
// without what `hideLeftOut` hides.
import AxeBuilder from "@axe-core/playwright";
import type { Locator } from "@playwright/test";

import { nextFrames } from "../../dispatch/e2e/frames";
import { watchTraffic } from "../../dispatch/e2e/traffic";
import { assertPageFits } from "../../dispatch/e2e/unclipped";
import {
  forkPages,
  heading,
  MAIN,
  machineLogin,
  PHONE,
  type Region,
  regions,
  SHELL,
  SIDEBAR,
  signedOutRegions,
} from "./accessibility-regions";
import { waitForQuiet } from "./flows";
import { expect, type Page, test } from "./test";

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const SCHEMES = ["light", "dark"] as const;
type Scheme = (typeof SCHEMES)[number];
/** The widths a page must fit with nothing scrolling sideways: a phone, a tablet and a desktop. */
const WIDTHS = [PHONE, { width: 768, height: 1024 }, { width: 1440, height: 900 }] as const;
/** More Tab presses than any region's walk takes to come back to its first stop. A walk that
 *  passes nothing twice but never comes back fails here. */
const MAX_TAB_PRESSES = 200;

const UPSTREAM_VIEW = "[data-upstream-view]";
const FORK_VIEW = "[data-fork-view]";
/** Both marks: the nearest one an element sits in decides whose it is. */
const MARKS = `${UPSTREAM_VIEW}, ${FORK_VIEW}`;

/** A serious or critical axe finding. */
interface Finding {
  rule: string;
  impact: string;
  scheme: Scheme;
  selector: string;
}

async function openRegion(page: Page, region: Region): Promise<void> {
  if (region.viewport !== undefined) await page.setViewportSize(region.viewport);
  await region.prepare?.(page);
  const href = typeof region.href === "string" ? region.href : await region.href(page);
  const traffic = watchTraffic(page);
  await page.goto(href);
  for (const locator of region.ready(page)) await expect(locator).toBeVisible();
  await expect(page.locator("[data-markdown-pending]")).toHaveCount(0);
  if (region.settles !== false) await waitForQuiet(traffic, "requests settle");
  await region.open?.(page);
  await expect(page.locator(region.selector), `${region.name}: one element`).toHaveCount(1);
  for (const selector of region.exclude ?? []) {
    await expect(page.locator(selector).first(), `${region.name}: ${selector}`).toBeAttached();
  }
}

/**
 * The fork elements inside an upstream mark of `region`, outside what the row leaves out. The
 * nearest mark decides, so axe reads them again; an upstream mark inside them stays out.
 */
const forkViewsOf = (region: Region) =>
  `${region.selector} ${UPSTREAM_VIEW} ${FORK_VIEW}${(region.exclude ?? [])
    .map((selector) => `:not(${selector}, ${selector} *)`)
    .join("")}`;

/** Runs `body` in light, then in dark, each once `region` is drawn in that scheme. */
async function inEachScheme(
  page: Page,
  region: Region,
  body: (scheme: Scheme) => Promise<void>
): Promise<void> {
  // As upstream's run: no colour is read part-way through a transition after the scheme changes.
  await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
  const backgrounds = new Set<string>();
  for (const scheme of SCHEMES) {
    await page.emulateMedia({ colorScheme: scheme });
    await region.drawn?.(page);
    backgrounds.add(
      await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)
    );
    await body(scheme);
  }
  // A check that read one scheme twice proves nothing about the other.
  expect(backgrounds.size, `${region.name}: light and dark draw different backgrounds`).toBe(2);
}

/** The serious and critical findings axe reports in `region`, in light and dark. */
async function scan(page: Page, region: Region): Promise<Finding[]> {
  const findings: Finding[] = [];
  await inEachScheme(page, region, async (scheme) => {
    const builder = new AxeBuilder({ page })
      .include(region.selector)
      .exclude(UPSTREAM_VIEW)
      .withTags(AXE_TAGS);
    for (const selector of region.exclude ?? []) builder.exclude(selector);
    // Axe refuses an include that matches nothing.
    const forkViews = forkViewsOf(region);
    if ((await page.locator(forkViews).count()) > 0) builder.include(forkViews);
    const results = await builder.analyze();
    await test.info().attach(`axe ${region.name} ${scheme}.json`, {
      body: JSON.stringify(results, null, 2),
      contentType: "application/json",
    });
    // A scan whose excludes left it nothing to read passes every rule it never ran.
    expect(results.passes.length, `${region.name}: rules that read something`).toBeGreaterThan(0);
    for (const violation of results.violations) {
      for (const node of violation.nodes) {
        const impact = node.impact ?? violation.impact;
        if (impact !== "serious" && impact !== "critical") continue;
        const selector = node.target
          .map((part) => (Array.isArray(part) ? part.join(" ") : String(part)))
          .join(" ");
        findings.push({ rule: violation.id, impact, scheme, selector });
      }
    }
  });
  return findings;
}

/** Where the focus rests after a Tab press. */
interface Stop {
  /** "first" when the focus is back at the walk's first stop, "again" at another stop the walk
   *  has passed, else null. */
  passed: "first" | "again" | null;
  /** The element's tag and name. */
  name: string;
  /** In the region, not in what it leaves out, and the fork's by its nearest mark. */
  inRegion: boolean;
  /** Its outline, or its `::before`'s when it has none: style, width and colour. */
  outline: string;
  /** FO1's outline shows on it, or on its `::before` when it has none: 2 px, in the `--focus`
   *  colour, with the control drawn, and, when the outline is on the `::before`, that `::before`
   *  drawn and at least as wide and high as the control (the walk does not read where it sits). */
  outlined: boolean;
}

/** A Tab stop in a region that does not show FO1's outline. */
type Unmarked = Pick<Stop, "name" | "outline"> & { scheme: Scheme };

/** The `--focus` colour in the scheme shown, as the browser computes it. */
function focusColour(page: Page): Promise<string> {
  return page.evaluate(() => {
    if (getComputedStyle(document.documentElement).getPropertyValue("--focus") === "") {
      throw new Error("the theme sets no --focus");
    }
    const probe = document.createElement("span");
    probe.style.color = "var(--focus)";
    document.body.append(probe);
    const computed = getComputedStyle(probe).color;
    probe.remove();
    return computed;
  });
}

/** The element that has the focus, read in the page, and marked as a stop of this walk: as its
 *  first stop on the walk's first press. The body stands for nothing having the focus. The body
 *  is marked only as a first stop, so a page with no stop comes round, and the focus can leave
 *  the page more than once before Tab comes back. */
function readStop({
  excluded,
  first,
  focus,
  marks,
  region,
  upstream,
}: {
  excluded: readonly string[];
  first: boolean;
  focus: string;
  marks: string;
  region: string;
  upstream: string;
}): Stop {
  const element = document.activeElement ?? document.body;
  const nothing = element === document.body;
  const mark = element.getAttribute("data-tab-walk");
  if (first || !nothing) element.setAttribute("data-tab-walk", first ? "first" : "");
  const passed = mark === "first" ? "first" : mark === null ? null : "again";
  if (nothing) {
    return { passed, inRegion: false, name: "nothing", outline: "", outlined: false };
  }
  const label = element.getAttribute("aria-label") ?? element.textContent?.trim().slice(0, 40);
  // A control with no outline of its own may draw FO1's on its `::before`, as ListRow does.
  const own = getComputedStyle(element);
  const before = getComputedStyle(element, "::before");
  const onBefore = own.outlineStyle === "none" && before.content !== "none";
  const style = onBefore ? before : own;
  const box = element.getBoundingClientRect();
  // Half a pixel for the rounding between the computed size and the box. The box is the border
  // box, so a bordered control whose `::before` has `inset: 0` against the control itself is
  // reported.
  const beforeDrawn =
    before.display !== "none" &&
    before.visibility === "visible" &&
    Number(before.opacity) > 0 &&
    Number.parseFloat(before.width) >= box.width - 0.5 &&
    Number.parseFloat(before.height) >= box.height - 0.5;
  return {
    passed,
    inRegion:
      element.closest(region) !== null &&
      !excluded.some((selector) => element.closest(selector) !== null) &&
      element.closest(marks)?.matches(upstream) !== true,
    name: `${element.tagName.toLowerCase()} "${label ?? ""}"`,
    outline: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`,
    outlined:
      style.outlineStyle !== "none" &&
      style.outlineWidth === "2px" &&
      style.outlineColor === focus &&
      box.width > 0 &&
      box.height > 0 &&
      element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      (!onBefore || beforeDrawn),
  };
}

/** The Tab stops in `region` that do not show FO1's outline, in light and dark. In each scheme the
 *  walk goes round the page until Tab comes back to its first stop, and fails at any other stop
 *  Tab comes back to first. A region with `tabStops: "none"` must have no stop at all. */
async function walk(page: Page, region: Region): Promise<Unmarked[]> {
  const unmarked: Unmarked[] = [];
  await inEachScheme(page, region, async (scheme) => {
    const focus = await focusColour(page);
    await page.evaluate(() => {
      for (const element of document.querySelectorAll("[data-tab-walk]")) {
        element.removeAttribute("data-tab-walk");
      }
    });
    let stops = 0;
    for (let press = 0; ; press += 1) {
      expect(press, `${region.name}: Tab comes back to its first stop`).toBeLessThan(
        MAX_TAB_PRESSES
      );
      await page.keyboard.press("Tab");
      await nextFrames(page);
      const stop = await page.evaluate(readStop, {
        first: press === 0,
        focus,
        excluded: region.exclude ?? [],
        marks: MARKS,
        region: region.selector,
        upstream: UPSTREAM_VIEW,
      });
      if (stop.passed === "first") break;
      expect(
        stop.passed,
        `${region.name}: Tab came back to ${stop.name} before its first stop`
      ).toBeNull();
      if (!stop.inRegion) continue;
      stops += 1;
      if (!stop.outlined) unmarked.push({ scheme, name: stop.name, outline: stop.outline });
    }
    if (region.tabStops === "none") {
      expect(stops, `${region.name}: no Tab stop in the region in ${scheme}`).toBe(0);
    } else {
      // A walk that stopped nowhere in the region proves nothing about it.
      expect(stops, `${region.name}: Tab stops in the region in ${scheme}`).toBeGreaterThan(0);
    }
  });
  return unmarked;
}

/** Hides what the width check leaves out of `region`, so it measures the fork's boxes in a layout
 *  without them: the region's own `exclude`, and each `data-upstream-view` mark that holds no fork
 *  mark. An upstream mark that holds one stays, since the fork's elements draw in it. The rule is
 *  live, so it also hides what mounts after it, as at a wider width. */
async function hideLeftOut(page: Page, region: Region): Promise<void> {
  const hidden = [`${UPSTREAM_VIEW}:not(:has(${FORK_VIEW}))`, ...(region.exclude ?? [])];
  await page.addStyleTag({ content: `${hidden.join(", ")} { display: none !important; }` });
}

/** Each box that scrolls (`overflow-x: auto` or `scroll`) or clips with `overflow-x: clip`
 *  content wider than itself. A box whose `overflow-x` is `hidden`, as cut text (`truncate`) is,
 *  is not read. FR4 lets a table's, a board's or a code block's own box, and a field, be wider
 *  inside; the pages read here draw only a table and fields: packages/ui's Table scrolls a table
 *  wider than its column in its own box, and Chrome clips (`input`) or scrolls (`textarea`) a
 *  field around its own value. */
async function wideBoxes(page: Page): Promise<string[]> {
  return page.evaluate((allowed) => {
    const found: string[] = [];
    for (const box of document.body.querySelectorAll(`:not(${allowed})`)) {
      const { overflowX } = getComputedStyle(box);
      const does =
        overflowX === "clip"
          ? "clips"
          : overflowX === "auto" || overflowX === "scroll"
            ? "scrolls"
            : null;
      if (does === null || box.scrollWidth <= box.clientWidth) continue;
      const name =
        box.getAttribute("data-testid") ??
        box.getAttribute("data-slot") ??
        box.getAttribute("aria-label") ??
        box.getAttribute("class")?.slice(0, 60);
      found.push(
        `${box.tagName.toLowerCase()} "${name ?? ""}" ${does} ${box.scrollWidth} px in ${box.clientWidth} px`
      );
    }
    return found;
  }, '[data-slot="table-container"], input, textarea');
}

/** Each region, opened once: axe reads it in light and dark, then Tab walks it in light and dark,
 *  so the walk moves the focus only after both scans. */
function checkEach(list: readonly Region[]): void {
  for (const region of list) {
    const walked = region.tabStops !== "skip";
    const walkName =
      region.tabStops === "none"
        ? " and no Tab stop"
        : walked
          ? ", and shows the focus outline at each Tab stop"
          : "";
    test(`the ${region.name} has no serious or critical axe finding${walkName}, in light and dark`, async ({
      page,
    }) => {
      await openRegion(page, region);
      expect.soft(await scan(page, region), `${region.name}: axe findings`).toEqual([]);
      if (!walked) return;
      expect
        .soft(await walk(page, region), `${region.name}: Tab stops without the outline`)
        .toEqual([]);
    });
  }
}

/** Resizes the page to `viewport`, and waits for the layout drawn for that width before anything
 *  reads it. The shell draws the sidebar, or the issue frame's icon rail, only from 768 px, from
 *  React state that follows the width, and the sidebar then fetches what it lists; the sidebar or
 *  icon-rail count below proves that redraw. From 1280 px the frame's fill and the Inbox's reading
 *  pane also follow React state, with nothing to count: the two frames and the quiet window cover
 *  that redraw. A page with no shell lays out by CSS alone. */
async function resize(
  page: Page,
  region: Region,
  viewport: { width: number; height: number }
): Promise<void> {
  const traffic = watchTraffic(page);
  await page.setViewportSize(viewport);
  await nextFrames(page);
  if ((await page.locator(SHELL).count()) > 0) {
    await expect(
      page.locator(`${SIDEBAR}, [data-testid="icon-rail"]`),
      `${region.name}: the layout for ${viewport.width} px`
    ).toHaveCount(viewport.width >= 768 ? 1 : 0);
  }
  if (region.settles !== false) {
    await waitForQuiet(traffic, `${region.name}: requests settle at ${viewport.width} px`);
  }
}

/** Each page, opened once and resized to each width: the page fits the window, and no box in it
 *  scrolls or clips content wider than itself (`wideBoxes`). */
function fitEach(list: readonly Region[]): void {
  for (const region of list) {
    test(`the ${region.name} fits 390, 768 and 1440 px, and \`wideBoxes\` names no box in it`, async ({
      page,
    }) => {
      await openRegion(page, { ...region, viewport: PHONE });
      await hideLeftOut(page, region);
      for (const viewport of WIDTHS) {
        await resize(page, region, viewport);
        await assertPageFits(page);
        expect(await wideBoxes(page), `${region.name} at ${viewport.width} px`).toEqual([]);
      }
    });
  }
}

checkEach(regions);
fitEach(forkPages);

test.describe("signed out", () => {
  test.use({ signedIn: false });
  checkEach(signedOutRegions);
  fitEach(signedOutRegions);
});

// The run's own controls, on the machine login page: an input with no label fails the scan in the
// fork's page, which main draws inside upstream's error boundary and its `ForkView`, and passes in
// an upstream widget's mark, which the scan leaves out. Without that `ForkView` the page is under
// the boundary's mark alone, and the first control passes, so it fails.
const appendInput = (parent: Locator) =>
  parent.evaluate((at) => at.append(document.createElement("input")));
/** The machine login page's section, in a fork mark inside the main region's upstream error
 *  boundary. */
const machineLoginSection = (page: Page) => heading(page, "Enter machine login code").locator("..");
/** The live views' mark, the last child of main, which holds no fork mark. */
const liveViewsMark = (page: Page) => page.locator(`${MAIN} > ${UPSTREAM_VIEW}`).last();

test("an input without its label fails the scan in a fork region", async ({ page }) => {
  await openRegion(page, machineLogin);
  await appendInput(machineLoginSection(page));
  const findings = await scan(page, machineLogin);
  expect(findings.map(({ rule, impact, scheme }) => ({ rule, impact, scheme }))).toEqual([
    { rule: "label", impact: "critical", scheme: "light" },
    { rule: "label", impact: "critical", scheme: "dark" },
  ]);
});

test("an input without its label inside a `data-upstream-view` mark is left out", async ({
  page,
}) => {
  await openRegion(page, machineLogin);
  await appendInput(liveViewsMark(page));
  await expect(page.locator(`${MAIN} ${UPSTREAM_VIEW} > input`)).toHaveCount(1);
  expect(await scan(page, machineLogin)).toEqual([]);
});

// The run's own controls for the walk and the widths, on the machine login page: each test's name
// says what the check does with what the test adds. Unless a test names another place, what it
// adds goes in the page's section, which sits in a fork mark inside the main region's upstream
// error boundary, so the walk and the width check prove they read a fork mark inside an upstream
// one.

const appendButton = (
  parent: Locator,
  name: string,
  { outline, className }: { outline?: string; className?: string } = {}
) =>
  parent.evaluate(
    (at, made) => {
      const button = document.createElement("button");
      button.textContent = made.name;
      if (made.outline !== undefined) button.style.outline = made.outline;
      if (made.className !== undefined) button.className = made.className;
      at.append(button);
    },
    { name, outline, className }
  );

test("a control without FO1's outline fails the Tab walk", async ({ page }) => {
  await openRegion(page, machineLogin);
  const section = machineLoginSection(page);
  await appendButton(section, "No outline", { outline: "none" });
  await appendButton(section, "Thin outline", { outline: "1px solid var(--focus)" });
  await appendButton(section, "Other colour", { outline: "2px solid rgb(0, 128, 0)" });
  const unmarked = await walk(page, machineLogin);
  expect(unmarked.map(({ scheme, name }) => ({ scheme, name }))).toEqual([
    { scheme: "light", name: 'button "No outline"' },
    { scheme: "light", name: 'button "Thin outline"' },
    { scheme: "light", name: 'button "Other colour"' },
    { scheme: "dark", name: 'button "No outline"' },
    { scheme: "dark", name: 'button "Thin outline"' },
    { scheme: "dark", name: 'button "Other colour"' },
  ]);
});

test("a control without FO1's outline in an upstream widget's mark is left out of the Tab walk", async ({
  page,
}) => {
  await openRegion(page, machineLogin);
  await appendButton(liveViewsMark(page), "Upstream control", { outline: "none" });
  expect(await walk(page, machineLogin)).toEqual([]);
});

// packages/ui's ListRow draws FO1's outline on its `::before`, over the whole row, and none on the
// row itself: the button takes ListRow content's outline classes, and `relative` from its row.
test("a control that draws FO1's outline on its `::before` passes the Tab walk", async ({
  page,
}) => {
  await openRegion(page, machineLogin);
  await appendButton(machineLoginSection(page), "Outline before", {
    className:
      "relative outline-none before:absolute before:inset-0 focus-visible:before:outline-2 focus-visible:before:-outline-offset-2 focus-visible:before:outline-focus",
  });
  expect(await walk(page, machineLogin)).toEqual([]);
});

// A `::before` that carries FO1's outline but is hidden, or smaller than the control either way, is
// reported: Chromium draws a 1 px `::before`'s outline as a line, not round the control. The hidden
// one is sized past the control, so only its `display` fails it.
test("a control whose `::before` is hidden or smaller than the control fails the Tab walk", async ({
  page,
}) => {
  await openRegion(page, machineLogin);
  await page.addStyleTag({
    content:
      'button[class*="before-"]::before { content: ""; position: absolute; inset: 0; outline: 2px solid var(--focus); } button.before-hidden::before { display: none; width: 9999px; height: 9999px; } button.before-invisible::before { visibility: hidden; } button.before-clear::before { opacity: 0; } button.before-short::before { inset: 0 0 auto 0; height: 1px; } button.before-narrow::before { inset: 0 auto 0 0; width: 1px; }',
  });
  const section = machineLoginSection(page);
  const names = ["hidden", "invisible", "clear", "short", "narrow"];
  for (const name of names) {
    await appendButton(section, `Before ${name}`, {
      outline: "none",
      className: `relative before-${name}`,
    });
  }
  const unmarked = await walk(page, machineLogin);
  expect(unmarked.map(({ scheme, name }) => ({ scheme, name }))).toEqual(
    (["light", "dark"] as const).flatMap((scheme) =>
      names.map((name) => ({ scheme, name: `button "Before ${name}"` }))
    )
  );
});

test("a Tab loop that never comes back to the first stop fails the Tab walk", async ({ page }) => {
  await openRegion(page, machineLogin);
  await page.locator(MAIN).evaluate((at) => {
    const button = (name: string) => {
      const made = document.createElement("button");
      made.textContent = name;
      made.style.outline = "2px solid var(--focus)";
      at.append(made);
      return made;
    };
    const one = button("Loop one");
    const two = button("Loop two");
    two.addEventListener("keydown", (event) => {
      if (event.key !== "Tab" || event.shiftKey) return;
      event.preventDefault();
      one.focus();
    });
  });
  await expect(walk(page, machineLogin)).rejects.toThrow(
    'Tab came back to button "Loop one" before its first stop'
  );
});

/** Adds content 2000 px wide and 1 px high to `parent`, wider than each width the check reads.
 *  Content with no height adds nothing to scroll to. */
const appendWide = (parent: Locator) =>
  parent.evaluate((at) => {
    const wide = document.createElement("div");
    wide.style.cssText = "width: 2000px; height: 1px";
    at.append(wide);
  });

/** Adds to `parent` a box named `testid` that scrolls sideways, holding that wide content. */
async function appendScrollingBox(parent: Locator, testid: string): Promise<Locator> {
  await parent.evaluate((at, name) => {
    const box = document.createElement("div");
    box.dataset.testid = name;
    box.style.overflowX = "auto";
    at.append(box);
  }, testid);
  const box = parent.locator(`[data-testid="${testid}"]`);
  await appendWide(box);
  return box;
}

test("a box that scrolls sideways fails the width check", async ({ page }) => {
  await openRegion(page, { ...machineLogin, viewport: PHONE });
  await appendScrollingBox(machineLoginSection(page), "wide-box");
  await hideLeftOut(page, machineLogin);
  expect(await wideBoxes(page)).toEqual([
    expect.stringMatching(/^div "wide-box" scrolls 2000 px in \d+ px$/),
  ]);
});

test("a box that scrolls sideways in an upstream widget's mark is left out of the width check", async ({
  page,
}) => {
  await openRegion(page, { ...machineLogin, viewport: PHONE });
  const box = await appendScrollingBox(liveViewsMark(page), "wide-upstream-box");
  await hideLeftOut(page, machineLogin);
  await expect(box).toBeHidden();
  expect(await wideBoxes(page)).toEqual([]);
});

// An upstream view that mounts after the check has hidden what it leaves out, as a view drawn only
// from 768 px does.
test("a box in an upstream widget's mark that mounts from 768 px is left out of the width check", async ({
  page,
}) => {
  await openRegion(page, { ...machineLogin, viewport: PHONE });
  await hideLeftOut(page, machineLogin);
  await resize(page, machineLogin, WIDTHS[1]);
  await machineLoginSection(page).evaluate((at) => {
    const mark = document.createElement("span");
    mark.dataset.upstreamView = "";
    mark.dataset.testid = "late-mark";
    at.append(mark);
  });
  const box = await appendScrollingBox(page.getByTestId("late-mark"), "late-upstream-box");
  await expect(box).toBeHidden();
  expect(await wideBoxes(page)).toEqual([]);
});

test("a field's own value wider than the field passes the width check", async ({ page }) => {
  await openRegion(page, { ...machineLogin, viewport: PHONE });
  await page.locator(MAIN).evaluate((at) => {
    const input = document.createElement("input");
    input.style.width = "80px";
    input.value = "x".repeat(200);
    const area = document.createElement("textarea");
    area.style.width = "80px";
    area.wrap = "off";
    area.value = "x".repeat(200);
    at.append(input, area);
  });
  await hideLeftOut(page, machineLogin);
  expect(await wideBoxes(page)).toEqual([]);
});

// At 390 px the page grows wider than the window. From 768 px the content panel clips it, and the
// check names the box that clips.
test("content wider than the window fails the width check at each width", async ({ page }) => {
  await openRegion(page, { ...machineLogin, viewport: PHONE });
  await appendWide(page.locator(MAIN));
  await hideLeftOut(page, machineLogin);
  for (const viewport of WIDTHS) {
    await resize(page, machineLogin, viewport);
    if (viewport === PHONE) {
      await expect(assertPageFits(page)).rejects.toThrow("px wide in a 390px viewport");
      expect(await wideBoxes(page), "at 390 px").toEqual([]);
    } else {
      await assertPageFits(page);
      expect(await wideBoxes(page), `at ${viewport.width} px`).toEqual([
        expect.stringMatching(/^div "flex-1 md:overflow-clip [^"]*" clips \d+ px in \d+ px$/),
      ]);
    }
  }
});
