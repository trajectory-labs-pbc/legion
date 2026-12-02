// The axe run: each region the fork draws, in light and in dark, read by axe at WCAG 2.0 and 2.1
// level A and AA, the tags upstream's accessibility.e2e.ts reads its pages at. A row fails on any
// serious or critical finding, and accepts none. Each scan leaves out what upstream draws inside
// the region: each component of the seam draws inside a `data-upstream-view` mark, and upstream's
// own axe run reads those. Fork elements passed into a marked component sit in a
// `data-fork-view` mark inside it, which the scan reads again. The run seeds, so it is local
// only: the deployed mode leaves this file out (modes.ts).
// It also probes the pointer target of each small control on the machine login page (PT2).
import AxeBuilder from "@axe-core/playwright";
import type { Locator } from "@playwright/test";

import { createAsk } from "../../dispatch/e2e/api";
import type { FakeLauncherCredential } from "../../dispatch/e2e/fake-broker";
import { setLauncherCredentials, setMachineLogins } from "../../dispatch/e2e/fake-broker-helpers";
import { withIssuePage } from "../../dispatch/e2e/issue-page-option";
import { watchTraffic } from "../../dispatch/e2e/traffic";
import type { RecordResponse } from "../../dispatch/web/src/api/types";
import { AGENT, heldStatusChange, runIssue, waitForQuiet } from "./flows";
import { SIGN_OUT } from "./modes";
import { expect, type Page, runName, test } from "./test";

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const SCHEMES = ["light", "dark"] as const;
const PHONE = { width: 390, height: 844 };
const ASK = `${runName} ask?`;
const MACHINE_CODE = "WXYZ-4321";
/** Upstream's `LIVE_SOCKET_STUCK_MS`: how long a live socket reconnects before the page says live
 *  updates are not reaching it. */
const LIVE_SOCKET_STUCK_MS = 120_000;

const ROOT = "#root";
const SHELL = '[data-testid="app-shell"]';
const MAIN = '[data-testid="main-content"]';
const SIDEBAR = '[data-testid="sidebar"]';
const STATUS_CORNER = 'div:has(> [data-testid="connection-status"])';
const UPSTREAM_VIEW = "[data-upstream-view]";
const FORK_VIEW = "[data-fork-view]";

interface Region {
  name: string;
  /** The path to open, or how to make the record it names. */
  href: string | ((page: Page) => Promise<string>);
  /** The region's element; axe reads only inside it. */
  selector: string;
  /** What axe leaves out of it beside upstream's widgets: a region another row reads, or an
   *  upstream page. */
  exclude?: readonly string[];
  viewport?: { width: number; height: number };
  /** Runs before the page opens: the records it draws, and any request it must not send. */
  prepare?: (page: Page) => Promise<void>;
  /** What shows once the page is drawn. */
  ready: (page: Page) => Locator[];
  /** False where a request is held unanswered, so the page never goes quiet. */
  settles?: false;
  /** Opens the region once the page is drawn, and waits until it shows. */
  open?: (page: Page) => Promise<void>;
  /** What the region must draw in each scheme, checked before that scheme's scan. */
  drawn?: (page: Page) => Promise<void>;
}

/** A serious or critical axe finding. */
interface Finding {
  rule: string;
  impact: string;
  scheme: (typeof SCHEMES)[number];
  selector: string;
}

/** An open ask of the person's, so the Inbox and its counts draw a row and not an empty state. */
async function seedAsk(page: Page): Promise<void> {
  const issue = await runIssue(page, "axe issue");
  await createAsk(issue, { options: [{ label: "Ship" }], question: ASK }, AGENT);
}

/** A machine login pending on alice, whom upstream's `test` signs in, which a typed code looks
 *  up; with `dispatchScopes`, a Dispatch sign-in asking for them. */
async function seedMachineLogin(dispatchScopes: string[] | null = null): Promise<void> {
  const record: RecordResponse = {
    approver: "alice",
    decided: null,
    dispatch_scopes: dispatchScopes,
    enrollment: null,
    expires_at: new Date(Date.now() + 60 * 60_000).toISOString(),
    identifiers: ["worker-7.example.com"],
    kind: "launcher_credential",
    lifetime_seconds: 900,
    reason: "",
    record_id: "record-machine-login",
    requested_at: "2026-09-27T00:00:00Z",
    rules_version: "v3",
    session: { enrollment: null, request: null },
    service: null,
    state: "pending",
  };
  await setMachineLogins([{ code: MACHINE_CODE, record }]);
}

/** Types the seeded code and looks it up. */
async function lookUpCode(page: Page): Promise<void> {
  await page.getByLabel("Code shown on the machine").fill(MACHINE_CODE);
  await page.getByRole("button", { name: "Look up" }).click();
  await expect(page.getByRole("button", { name: "Approve" })).toBeVisible();
}

/** Holds every request to `url` unanswered. */
const hold = (url: string | RegExp) => async (page: Page) => {
  await page.route(url, () => undefined);
};
/** A page view's chunk, named for its seam file: `views/issue.tsx` builds `issue-<hash>.js`. */
const viewChunk = (name: string) => new RegExp(`/assets/${name}-[\\w-]{8}\\.js$`, "u");
const ISSUE_CHUNK = viewChunk("issue");
/** The new issue page, which the shell draws in the issue frame. */
const issueFrameOn = (page: Page) => withIssuePage(page.context(), "alice");
const issueHref = (title: string) => async (page: Page) => `/issues/${await runIssue(page, title)}`;
/** The issue frame: main is full width, and no content panel is drawn. */
async function issueFrameDrawn(page: Page): Promise<void> {
  await expect(page.locator(`main${MAIN}[data-shell-layout="full-width"]`)).toBeVisible();
  await expect(page.locator('[data-testid="content-panel"]')).toHaveCount(0);
}

const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
const inboxHeading = (page: Page) => [heading(page, "Inbox")];
const onInbox = {
  href: "/",
  prepare: seedAsk,
  ready: (page: Page) => [heading(page, "Inbox"), page.getByText(ASK).first()],
};
// On a phone the Inbox draws upstream's own bar in place of the compact header (INB-391), so the
// header and its drawer are read on another page of the shell.
const onAnswers = { href: "/answers", ready: (page: Page) => [heading(page, "Answered by you")] };
async function signOutFromMenu(page: Page): Promise<void> {
  await page.getByRole("button", { name: /^Signed in as / }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
}

const machineLogin: Region = {
  name: "machine login page",
  href: "/credentials/machine",
  selector: MAIN,
  ready: (page) => [heading(page, "Enter machine login code")],
};

const regions: readonly Region[] = [
  // The skip link, the status corner and the content panel's frame.
  { ...onInbox, name: "frame", selector: SHELL, exclude: [MAIN, SIDEBAR] },
  { ...onInbox, name: "sidebar", selector: SIDEBAR },
  {
    ...onInbox,
    name: "account menu",
    selector: '[role="menu"]',
    open: async (page) => {
      await page.getByRole("button", { name: /^Signed in as / }).click();
      await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
    },
  },
  { ...onAnswers, name: "compact header", selector: `${SHELL} > header`, viewport: PHONE },
  {
    ...onAnswers,
    name: "navigation drawer",
    selector: '[role="dialog"]',
    viewport: PHONE,
    open: async (page) => {
      await page.getByRole("button", { name: "Menu" }).click();
      await expect(page.getByRole("dialog", { name: "Navigation" })).toBeVisible();
    },
  },
  // The panel, and the page's heading row above upstream's Inbox.
  { ...onInbox, name: "content panel", selector: '[data-testid="content-panel"]' },
  {
    ...onInbox,
    name: "shortcuts sheet",
    selector: '[role="dialog"]',
    open: async (page) => {
      await page.locator(MAIN).focus();
      await page.keyboard.press("?");
      await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
    },
  },
  // The question opens only over an unsent change. Nothing here answers it.
  {
    name: "sign-out question",
    href: "/",
    selector: '[role="alertdialog"]',
    ready: inboxHeading,
    open: async (page) => {
      await heldStatusChange(page, "held issue");
      await signOutFromMenu(page);
      await expect(page.getByRole("alertdialog", { name: "Sign out?" })).toBeVisible();
    },
  },
  {
    name: "status corner with a refused sign-out",
    href: "/",
    selector: STATUS_CORNER,
    // A refused sign-out draws the refusal and keeps the session. An aborted one would not: the
    // page sends it again, as any write that got no answer.
    prepare: async (page) => {
      await page.route(`**${SIGN_OUT}`, (route) =>
        route.fulfill({ status: 403, json: { error: "Sign-out refused" } })
      );
    },
    ready: inboxHeading,
    open: async (page) => {
      await signOutFromMenu(page);
      await expect(
        page.locator(STATUS_CORNER).getByRole("button", { name: "Retry" })
      ).toBeVisible();
    },
  },
  {
    name: "status corner with live updates stopped",
    href: "/",
    selector: STATUS_CORNER,
    // The first live socket closes as a restart closes it, and each one after waits unanswered.
    prepare: async (page) => {
      await page.clock.install();
      let first = true;
      await page.routeWebSocket(/\/ws\/live$/u, async (route) => {
        if (!first) return new Promise<void>(() => undefined);
        first = false;
        await route.close({ code: 1012 });
      });
    },
    ready: inboxHeading,
    open: async (page) => {
      await expect(page.getByText("Reconnecting…")).toBeVisible();
      await page.clock.fastForward(LIVE_SOCKET_STUCK_MS);
      await expect(page.getByText("Live updates are not reaching this page")).toBeVisible();
    },
  },
  {
    name: "not-found page",
    href: `/${runName.toLowerCase()}-no-such-page`,
    selector: MAIN,
    ready: (page) => [heading(page, "Page not found")],
  },
  machineLogin,
  {
    ...machineLogin,
    name: "machine login page with a login looked up",
    prepare: () => seedMachineLogin(),
    open: lookUpCode,
  },
  {
    ...machineLogin,
    name: "machine login page whose read failed",
    prepare: async (page) => {
      await page.route("**/api/v1/credentials/capabilities", (route) =>
        route.fulfill({ status: 500 })
      );
    },
    ready: (page) => [page.getByText("Could not load the machine login page.")],
  },
  {
    name: "page fallback",
    href: "/machines",
    selector: MAIN,
    prepare: hold(viewChunk("machines")),
    ready: (page) => [page.getByRole("status", { name: "Loading the page" })],
    settles: false,
  },
  {
    name: "issue page fallback",
    href: issueHref("fallback issue"),
    selector: MAIN,
    prepare: hold(ISSUE_CHUNK),
    ready: (page) => [page.locator(`${MAIN} [aria-busy="true"]`)],
    settles: false,
  },
  // The issue frame draws upstream's icon rail and page in the fork's frame.
  {
    name: "issue frame",
    href: issueHref("frame issue"),
    selector: SHELL,
    exclude: [`${MAIN} > *`],
    prepare: issueFrameOn,
    ready: (page) => [page.getByRole("heading", { name: `${runName} frame issue` })],
    drawn: issueFrameDrawn,
  },
  {
    name: "issue frame fallback",
    href: issueHref("frame fallback issue"),
    selector: MAIN,
    prepare: async (page) => {
      await issueFrameOn(page);
      await hold(ISSUE_CHUNK)(page);
    },
    ready: (page) => [page.locator(`${MAIN} [aria-busy="true"]`)],
    settles: false,
    drawn: issueFrameDrawn,
  },
  {
    name: "loading page",
    href: "/",
    selector: ROOT,
    // Never answered, so the sign-in check stays out.
    prepare: hold("**/auth/whoami"),
    ready: (page) => [page.getByRole("status", { name: "Loading Dispatch" })],
    settles: false,
  },
  {
    name: "connection error page",
    href: "/",
    selector: ROOT,
    prepare: async (page) => {
      await page.route("**/auth/whoami", (route) => route.fulfill({ status: 500 }));
    },
    ready: (page) => [page.getByRole("alert").filter({ hasText: "Could not reach Dispatch." })],
  },
];

/** Regions only a reader nobody signed in sees. */
const signedOutRegions: readonly Region[] = [
  {
    name: "sign-in page",
    href: "/",
    selector: ROOT,
    ready: (page) => [heading(page, "Make the next decision clear.")],
  },
];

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

/** The serious and critical findings in `region`, in light and dark. */
async function scan(page: Page, region: Region): Promise<Finding[]> {
  // As upstream's run: no colour is read part-way through a transition after the scheme changes.
  await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
  const findings: Finding[] = [];
  const backgrounds = new Set<string>();
  for (const scheme of SCHEMES) {
    await page.emulateMedia({ colorScheme: scheme });
    await region.drawn?.(page);
    backgrounds.add(
      await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)
    );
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
  }
  // A scan that read one scheme twice proves nothing about the other.
  expect(backgrounds.size, `${region.name}: light and dark draw different backgrounds`).toBe(2);
  return findings;
}

function scanEach(list: readonly Region[]): void {
  for (const region of list) {
    test(`the ${region.name} has no serious or critical axe finding in light or dark`, async ({
      page,
    }) => {
      await openRegion(page, region);
      expect(await scan(page, region), `${region.name}: serious or critical findings`).toEqual([]);
    });
  }
}

scanEach(regions);

test.describe("signed out", () => {
  test.use({ signedIn: false });
  scanEach(signedOutRegions);
});

// The run's own controls, on the machine login page: an input with no label fails the scan in the
// fork's page, which main draws inside upstream's error boundary and its `ForkView`, and passes in
// an upstream widget's mark, which the scan leaves out. Without that `ForkView` the page is under
// the boundary's mark alone, and the first control passes, so it fails.
const appendInput = (parent: Locator) =>
  parent.evaluate((at) => at.append(document.createElement("input")));

test("an input without its label fails the scan in a fork region", async ({ page }) => {
  await openRegion(page, machineLogin);
  await appendInput(heading(page, "Enter machine login code").locator(".."));
  const findings = await scan(page, machineLogin);
  expect(findings.map(({ rule, impact, scheme }) => ({ rule, impact, scheme }))).toEqual([
    { rule: "label", impact: "critical", scheme: "light" },
    { rule: "label", impact: "critical", scheme: "dark" },
  ]);
});

test("an input without its label inside an upstream widget's wrapper is left out", async ({
  page,
}) => {
  await openRegion(page, machineLogin);
  // The live views' mark, the last child of main.
  await appendInput(page.locator(`${MAIN} > ${UPSTREAM_VIEW}`).last());
  await expect(page.locator(`${MAIN} ${UPSTREAM_VIEW} > input`)).toHaveCount(1);
  expect(await scan(page, machineLogin)).toEqual([]);
});

// The pointer targets (PT2); `targetFaults` says what breaks one. The four slots are PT2's controls
// other than IE1's glyphs; the app draws two today: cut text, and a sign-in's consent checkboxes.
const SMALL_CONTROLS = [
  '[data-slot="checkbox"]',
  '[data-slot="radio-group-item"]',
  '[data-slot="slider-thumb"]',
  'button[data-slot="truncated-text"]',
].join(", ");
/** The side of a small control's square, and the height of cut text's band (PT2). */
const TARGET = 24;
const NATIVE_CONTROLS = "button, input, select, textarea, summary";
/** Every control a pointer can use: a link, a native control, an element with one of these roles,
 *  or an element whose `tabindex` is anything but `-1`. */
const CONTROLS = [
  "a[href]",
  NATIVE_CONTROLS,
  "[role=button]",
  "[role=link]",
  "[role=checkbox]",
  "[role=radio]",
  "[role=switch]",
  "[role=slider]",
  "[role=combobox]",
  "[role=menuitem]",
  "[role=menuitemcheckbox]",
  "[role=menuitemradio]",
  "[role=option]",
  "[role=tab]",
  "[role=treeitem]",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");
/** PT2's holders (keyboard-and-feedback.md). An option is none: it holds no control. HTML lets a
 *  `button` take the link or tree row role, not the row, region, group or tab panel role, so
 *  those four, like a focusable element with no role, hold only on an element with no native
 *  control tag. */
const HOLDERS = [
  "a[href]:not([role])",
  "[role=link]",
  "[role=treeitem]",
  `:not(${NATIVE_CONTROLS}):is([tabindex]:not([role]), [role=row], [role=region], [role=group], [role=tabpanel])`,
].join(", ");

/** A live machine login whose machine name is too long for its cell, so the row cuts it. */
function cutLogin(credentialId: string): FakeLauncherCredential {
  const hour = 60 * 60_000;
  return {
    approved_by: "alice",
    credential_id: credentialId,
    dispatch_scopes: null,
    expired: false,
    expires_at: new Date(Date.now() + hour).toISOString(),
    host: `${credentialId}.${"build-runners.".repeat(12)}example.com`,
    issued_at: new Date(Date.now() - hour).toISOString(),
    listedFor: "alice",
    person: null,
    reason: "",
    service: null,
    subject: null,
  };
}

/** An expired Dispatch sign-in whose machine name, scopes line and reason are each too long for
 *  the cell, so its row stacks four cut lines: those three and the expired line. */
function cutSignIn(credentialId: string): FakeLauncherCredential {
  return {
    ...cutLogin(credentialId),
    // A word this build does not know is drawn as itself.
    dispatch_scopes: ["person", "p0", "read-every-build-runner-log-across-the-fleet"],
    expired: true,
    expires_at: new Date(Date.now() - 60_000).toISOString(),
    reason: `the nightly release tool on ${"the shared build runners, ".repeat(4)}for the deploys`,
  };
}

/** The machine login page listing `logins`, and its `count` small controls. */
async function machineLoginRows(
  page: Page,
  logins: FakeLauncherCredential[],
  count: number
): Promise<Locator> {
  await setLauncherCredentials(logins);
  await page.goto("/credentials/machine");
  await expect(page.getByRole("region", { name: "Machine logins" })).toBeVisible();
  const controls = page.locator(MAIN).locator(SMALL_CONTROLS);
  await expect(controls).toHaveCount(count);
  return controls;
}

/** The machine login page with two rows whose machine names are cut, and their two buttons. */
const cutRows = (page: Page) =>
  machineLoginRows(page, [cutLogin("cred-cut-1"), cutLogin("cred-cut-2")], 2);

/** What breaks PT2 at `control`. `misses`: each probe of its target, a 5 by 5 grid from edge to
 *  edge, that the pointer does not reach it at. `meets`: each control that holds it and is not in
 *  HOLDERS, drawn or not, visible or not, and each other control that does not hold it whose
 *  target meets its target. Left out: what the control holds, an element 1 px or less on a side
 *  (as Base UI's focus guards are) or not visible, Base UI's hidden inputs (an input that is
 *  `aria-hidden` at `tabindex="-1"`), and the other thumbs of the same slider. A pseudo-element
 *  click area on a control that is not small (a row's `::before`) is not measured: that control's
 *  target is its box. */
async function targetFaults(control: Locator): Promise<{ misses: string[]; meets: string[] }> {
  await control.scrollIntoViewIfNeeded();
  return control.evaluate(
    (element, { controls, holders, small, side }) => {
      // A small control's target is its square, or for cut text the band PT2 names, as wide as
      // the text. Below 1280 px upstream's floor makes that button 44 px tall, but its target, for
      // misses and meets alike, stays the 24 px band. Any other control's target, and a control
      // not drawn, is its box.
      const drawn = (box: DOMRect) => box.width > 1 && box.height > 1;
      const targetOf = (at: Element) => {
        const box = at.getBoundingClientRect();
        if (!at.matches(small) || !drawn(box)) return box;
        const band = at.matches('[data-slot="truncated-text"]');
        const width = band ? box.width : Math.max(box.width, side);
        const height = band ? side : Math.max(box.height, side);
        return new DOMRect(
          box.left + (box.width - width) / 2,
          box.top + (box.height - height) / 2,
          width,
          height
        );
      };
      const target = targetOf(element);
      const steps = [0, 0.25, 0.5, 0.75, 1];
      const misses = steps.flatMap((sy) =>
        steps.flatMap((sx) => {
          const x = target.left + 0.5 + sx * (target.width - 1);
          const y = target.top + 0.5 + sy * (target.height - 1);
          const hit = document.elementFromPoint(x, y);
          return element.contains(hit)
            ? []
            : [`(${x - target.left}, ${y - target.top}): ${hit?.outerHTML.slice(0, 80)}`];
        })
      );
      const slider = element.closest('[data-slot="slider"]');
      // Base UI gives its hidden inputs a 1 px box, but below 1280 px upstream's stylesheet floors
      // an input at 44 px, so the drawn test alone does not drop them. Only an input: a visible
      // button can carry the same two attributes.
      const others = document.querySelectorAll(
        `:is(${controls}, ${small}):not(input[aria-hidden="true"][tabindex="-1"])`
      );
      const meets = [...others].flatMap((other) => {
        if (element.contains(other)) return [];
        if (other.contains(element))
          return other.matches(holders) ? [] : [other.outerHTML.slice(0, 80)];
        if (getComputedStyle(other).visibility !== "visible") return [];
        if (slider?.contains(other) && other.closest('[data-slot="slider-thumb"]')) return [];
        const at = targetOf(other);
        const meet =
          drawn(at) &&
          at.left < target.right &&
          at.right > target.left &&
          at.top < target.bottom &&
          at.bottom > target.top;
        return meet ? [other.outerHTML.slice(0, 80)] : [];
      });
      return { misses, meets };
    },
    { controls: CONTROLS, holders: HOLDERS, small: SMALL_CONTROLS, side: TARGET }
  );
}

/** Expects each of `controls` to take the pointer across its whole target, meeting no other. A
 *  failure names the control by its text, else by its markup (a checkbox has no text). */
async function expectCleanTargets(controls: Locator): Promise<void> {
  for (const control of await controls.all()) {
    const label = await control.evaluate((at) => at.textContent || at.outerHTML.slice(0, 80));
    expect(await targetFaults(control), label).toEqual({ misses: [], meets: [] });
  }
}

test("each small control takes the pointer across its whole target, and its target meets no other", async ({
  page,
}) => {
  // One cut name, then the sign-in's four stacked cut lines.
  const logins = [cutLogin("cred-cut-1"), cutSignIn("cred-cut-2")];
  await expectCleanTargets(await machineLoginRows(page, logins, 5));
});

test("each consent checkbox of a looked-up sign-in takes the pointer across its whole target, and its target meets no other", async ({
  page,
}) => {
  await seedMachineLogin(["person", "p0"]);
  await page.goto("/credentials/machine");
  await lookUpCode(page);
  const main = page.locator(MAIN);
  await expect(main.locator('[data-slot="checkbox"]')).toHaveCount(2);
  await expectCleanTargets(main.locator(SMALL_CONTROLS));
});

/** How far the edge of a small control's target is from its middle line. */
const EDGE = TARGET / 2;

/** A 2 px box, for an element placed in a small control's target. */
const TINY = "display: block; width: 2px; height: 2px; padding: 0; border: 0";

/** Draws `html` fixed at `dy` px below the middle of `control`, at its centre line. */
async function drawBelow(control: Locator, dy: number, html: string): Promise<void> {
  await control.scrollIntoViewIfNeeded();
  await control.evaluate(
    (element, { dy, html }) => {
      const box = element.getBoundingClientRect();
      const at = document.createElement("div");
      at.style.cssText = `position: fixed; left: ${box.left + box.width / 2}px; top: ${box.top + box.height / 2 + dy}px; pointer-events: none`;
      at.innerHTML = html;
      document.body.append(at);
    },
    { dy, html }
  );
}

test("cut text with no band misses the pointer at its target's edges", async ({ page }) => {
  const control = (await cutRows(page)).first();
  await page.addStyleTag({ content: '[data-slot="truncated-text"]::after { display: none; }' });
  expect((await targetFaults(control)).misses.length).toBeGreaterThan(0);
});

test('a control whose box sits in a small control\'s target meets it, unless it is not drawn, not visible or a Base UI hidden input (an input `aria-hidden` at `tabindex="-1"`)', async ({
  page,
}) => {
  const control = (await cutRows(page)).first();
  await drawBelow(
    control,
    -EDGE + 1,
    `<button aria-hidden="true" tabindex="-1" style="${TINY}"></button>`
  );
  await drawBelow(control, -EDGE + 5, `<button style="${TINY}; visibility: hidden"></button>`);
  // 1 px, as Base UI's focus guards are.
  await drawBelow(control, -EDGE + 9, `<button style="${TINY}; width: 1px; height: 1px"></button>`);
  await drawBelow(control, EDGE - 9, `<input tabindex="-1" style="${TINY}">`);
  await drawBelow(control, EDGE - 5, `<input aria-hidden="true" style="${TINY}">`);
  expect(await targetFaults(control)).toEqual({
    misses: [],
    meets: [
      expect.stringMatching(/^<button aria-hidden="true"/),
      expect.stringMatching(/^<input tabindex="-1"/),
      expect.stringMatching(/^<input aria-hidden="true"/),
    ],
  });
});

test("Base UI's hidden input meets no target, even at upstream's 44 px floor", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 720 });
  const control = (await cutRows(page)).first();
  await drawBelow(
    control,
    -EDGE + 1,
    '<input aria-hidden="true" tabindex="-1" style="position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; border: 0; overflow: hidden; clip-path: inset(50%)">'
  );
  const input = page.locator('input[aria-hidden="true"]').last();
  expect(await input.evaluate((at) => [at.clientWidth, at.clientHeight])).toEqual([44, 44]);
  expect(await targetFaults(control)).toEqual({ misses: [], meets: [] });
});

test('an element at tabindex="-1" that is no link and no native control meets a small control\'s target only by its role', async ({
  page,
}) => {
  const control = (await cutRows(page)).first();
  await drawBelow(control, -EDGE + 3, `<div tabindex="-1" style="${TINY}"></div>`);
  await drawBelow(
    control,
    -EDGE + 7,
    `<span role="switch" aria-checked="false" tabindex="-1" style="${TINY}"></span>`
  );
  expect(await targetFaults(control)).toEqual({
    misses: [],
    meets: [expect.stringMatching(/^<span role="switch"/)],
  });
});

test("a small control whose square meets a small control's band meets it", async ({ page }) => {
  const control = (await cutRows(page)).first();
  // Its 16 px box starts 2 px past the band's edge; its square starts 4 px higher, inside the
  // band.
  await drawBelow(
    control,
    EDGE + 2,
    '<span data-slot="checkbox" role="checkbox" aria-checked="false" style="display: block; width: 16px; height: 16px"></span>'
  );
  expect(await targetFaults(control)).toEqual({ misses: [], meets: [expect.any(String)] });
});

test("a region, a group, a tab panel, a link, a tree row or a grid row holds a small control, and any other control, an option too, that holds one meets it", async ({
  page,
}) => {
  const checkbox = '<span data-slot="checkbox" role="checkbox" aria-checked="false"></span>';
  // Each case is a holder (`null`) or the start of the meet it must report. An option holds no
  // control (PT2). The first button, the summary and the select sit at tabindex 0, and the next
  // two buttons have the group and row roles, so only the native-control guard in HOLDERS keeps
  // each from being a holder. The last two `role="button"` divs, one not drawn and one not
  // visible, show that a control holding one is judged before the drawn and visibility skips.
  const cases: [html: string, meet: RegExp | null][] = [
    [
      `<section aria-label="Scroll" tabindex="0" style="overflow: auto">${checkbox}</section>`,
      null,
    ],
    [
      `<section role="region" aria-label="Scroll" tabindex="0" style="overflow: auto">${checkbox}</section>`,
      null,
    ],
    [`<div role="tabpanel" tabindex="0">${checkbox}</div>`, null],
    [`<div role="group" tabindex="0">${checkbox}</div>`, null],
    [`<a href="#g" role="group">${checkbox}</a>`, null],
    [`<div role="treeitem" aria-selected="false" tabindex="0">${checkbox}</div>`, null],
    [`<a href="#row">${checkbox}</a>`, null],
    [`<div role="link" tabindex="0">${checkbox}</div>`, null],
    [`<div role="grid"><div role="row" tabindex="0">${checkbox}</div></div>`, null],
    [
      `<div role="listbox"><div role="option" aria-selected="false" tabindex="-1">${checkbox}</div></div>`,
      /^<div role="option"/,
    ],
    [
      `<button type="button" tabindex="0">${checkbox}</button>`,
      /^<button type="button" tabindex="0"/,
    ],
    [
      `<button type="button" role="group">${checkbox}</button>`,
      /^<button type="button" role="group"/,
    ],
    [`<button type="button" role="row">${checkbox}</button>`, /^<button type="button" role="row"/],
    [`<details open><summary tabindex="0">${checkbox}</summary></details>`, /^<summary/],
    [`<select tabindex="0" size="4">${checkbox}</select>`, /^<select/],
    [`<div role="button" tabindex="0">${checkbox}</div>`, /^<div role="button"/],
    [`<a href="#menu" role="menuitem">${checkbox}</a>`, /^<a href="#menu" role="menuitem"/],
    [
      `<div role="button" tabindex="0" style="display: contents">${checkbox}</div>`,
      /^<div role="button" tabindex="0" style="display: contents"/,
    ],
    [
      '<div role="button" style="visibility: hidden"><span data-slot="checkbox" role="checkbox" aria-checked="false" style="visibility: visible"></span></div>',
      /^<div role="button" style="visibility: hidden"/,
    ],
  ];
  await page.setContent(`
    <style>[data-slot="checkbox"] { display: block; width: 16px; height: 16px; margin: 20px; }</style>
    ${cases.map(([html]) => html).join("\n")}
  `);
  const controls = page.locator('[data-slot="checkbox"]');
  await expect(controls).toHaveCount(cases.length);
  const found: { html: string; meets: string[] }[] = [];
  for (const [index, [html]] of cases.entries()) {
    found.push({ html, meets: (await targetFaults(controls.nth(index))).meets });
  }
  expect(found).toEqual(
    cases.map(([html, meet]) => ({
      html,
      meets: meet === null ? [] : [expect.stringMatching(meet)],
    }))
  );
});
