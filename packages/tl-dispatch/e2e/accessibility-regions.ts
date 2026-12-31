// The regions and pages the accessibility run opens (accessibility.e2e.ts): the records each
// seeds, how it opens, and what it must draw before the run reads it.
import type { Locator } from "@playwright/test";

import { createAsk } from "../../dispatch/e2e/api";
import type { FakeLauncherCredential } from "../../dispatch/e2e/fake-broker";
import { setLauncherCredentials, setMachineLogins } from "../../dispatch/e2e/fake-broker-helpers";
import { withIssuePage } from "../../dispatch/e2e/issue-page-option";
import type { RecordResponse } from "../../dispatch/web/src/api/types";
import { ACCOUNT, AGENT, heldStatusChange, runIssue } from "./flows";
import { issuePageOn } from "./issue/page";
import { seedIssue } from "./issue/seed";
import { SIGN_OUT } from "./modes";
import { expect, type Page, runName } from "./test";

export const PHONE = { width: 390, height: 844 };
const ASK = `${runName} ask?`;
const MACHINE_CODE = "WXYZ-4321";
/** Upstream's `LIVE_SOCKET_STUCK_MS`: how long a live socket reconnects before the page says live
 *  updates are not reaching it. */
const LIVE_SOCKET_STUCK_MS = 120_000;

const ROOT = "#root";
export const SHELL = '[data-testid="app-shell"]';
export const MAIN = '[data-testid="main-content"]';
export const SIDEBAR = '[data-testid="sidebar"]';
const STATUS_CORNER = 'div:has(> [data-testid="connection-status"])';
const TOOLTIP = '[data-slot="tooltip-content"]';

export interface Region {
  name: string;
  /** The path to open, or how to make the record it names. */
  href: string | ((page: Page) => Promise<string>);
  /** The region's element: axe reads only inside it, and the Tab walk counts only the stops in
   *  it. */
  selector: string;
  /** What each check leaves out of the region beside upstream's marked views: a region another
   *  row reads, or an upstream page. axe and the Tab walk skip it, and the width check hides it. */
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
  /** What the region must draw in each scheme, checked before that scheme's scan and walk. */
  drawn?: (page: Page) => Promise<void>;
  /** "none" where the region holds no control, so the walk must find no stop in it. "skip" where
   *  it is not walked: a menu, which the arrow keys move in and Tab leaves, or a tooltip, which
   *  shows on hover. */
  tabStops?: "none" | "skip";
}

/** An open ask of the person's, so the Inbox and its counts draw a row and not an empty state. */
async function seedAsk(page: Page): Promise<void> {
  const issue = await runIssue(page, "axe issue");
  await createAsk(issue, { options: [{ label: "Ship" }], question: ASK }, AGENT);
}

/** A machine login pending on alice, whom upstream's `test` signs in, which a typed code looks
 *  up: a Dispatch sign-in where `dispatchScopes` is a list. */
export async function seedMachineLogin(dispatchScopes: string[] | null): Promise<void> {
  const record: RecordResponse = {
    approver: "alice",
    decided: null,
    dispatch_scopes: dispatchScopes,
    enrollment: null,
    expires_at: new Date(Date.now() + 60 * 60_000).toISOString(),
    identifiers: ["worker-7.example.com"],
    kind: "launcher_credential",
    lifetime_seconds: 900,
    machine_account: null,
    reason: "",
    record_id: "record-machine-login",
    requested_at: "2026-09-27T00:00:00Z",
    rules_version: "v3",
    session: { enrollment: null, request: null },
    service: null,
    state: "pending",
    thumbprint: null,
  };
  await setMachineLogins([{ code: MACHINE_CODE, record }]);
}

/** A live machine login of alice's on `host`, issued at `issuedAt`, that expires in an hour. */
export function liveLogin(
  credentialId: string,
  host: string,
  issuedAt = new Date()
): FakeLauncherCredential {
  return {
    approved_by: "alice",
    credential_id: credentialId,
    dispatch_scopes: null,
    expired: false,
    expires_at: new Date(Date.now() + 60 * 60_000).toISOString(),
    host,
    issued_at: issuedAt.toISOString(),
    listedFor: "alice",
    person: null,
    reason: "",
    service: null,
    subject: null,
  };
}

/** A live machine login of alice's, so the page lists it with its Revoke. */
async function seedListedLogin(): Promise<void> {
  await setLauncherCredentials([liveLogin("cred-worker-7", "worker-7.example.com")]);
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

export const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
const inboxHeading = (page: Page) => [heading(page, "Inbox")];
const onInbox = {
  href: "/",
  prepare: seedAsk,
  ready: (page: Page) => [heading(page, "Inbox"), page.getByText(ASK).first()],
};
// On a phone the Inbox draws upstream's own bar in place of the compact header (INB-391), so the
// header and its drawer are read on another page of the shell.
const onAgents = { href: "/agents", ready: (page: Page) => [heading(page, "Agents")] };
const accountButton = (page: Page) => page.getByRole("button", ACCOUNT);
async function signOutFromMenu(page: Page): Promise<void> {
  await accountButton(page).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
}

export const machineLogin: Region = {
  name: "machine login page",
  href: "/credentials/machine",
  selector: MAIN,
  ready: (page) => [heading(page, "Machine logins")],
};
/** The listed login's Revoke, and the question it opens. */
const REVOKE = /^Revoke the machine login for worker-7\.example\.com/u;
const revokeButton = (page: Page) => page.getByRole("button", { name: REVOKE });
const machineLoginListed: Region = {
  ...machineLogin,
  name: "machine login page with a login listed",
  prepare: seedListedLogin,
  ready: (page) => [...machineLogin.ready(page), revokeButton(page)],
};
async function lookUp(page: Page): Promise<void> {
  await page.getByLabel("Code shown on the machine").fill(MACHINE_CODE);
  await page.getByRole("button", { name: "Look up" }).click();
}
/** Types the seeded code and looks it up. */
export async function lookUpCode(page: Page): Promise<void> {
  await lookUp(page);
  await expect(page.getByRole("button", { name: "Approve" })).toBeVisible();
}
// A box for each scope the sign-in asks for; a scope the page does not know draws as its word.
const signInLookedUp: Region = {
  ...machineLogin,
  name: "machine login page with a Dispatch sign-in looked up",
  prepare: () => seedMachineLogin(["person", "deploy"]),
  open: async (page) => {
    await lookUp(page);
    await expect(page.getByRole("checkbox", { name: "deploy" })).toBeVisible();
  },
};
const notFoundPage: Region = {
  name: "not-found page",
  href: `/${runName.toLowerCase()}-no-such-page`,
  selector: MAIN,
  ready: (page) => [heading(page, "Page not found")],
};
// The issue frame draws upstream's icon rail and page in the fork's frame.
const issueFrame: Region = {
  name: "issue frame",
  href: issueHref("frame issue"),
  selector: SHELL,
  exclude: [`${MAIN} > *`],
  prepare: issueFrameOn,
  ready: (page) => [page.getByRole("heading", { name: `${runName} frame issue` })],
  drawn: issueFrameDrawn,
};
const connectionErrorPage: Region = {
  name: "connection error page",
  href: "/",
  selector: ROOT,
  prepare: async (page) => {
    await page.route("**/auth/whoami", (route) => route.fulfill({ status: 500 }));
  },
  ready: (page) => [page.getByRole("alert").filter({ hasText: "Could not reach Dispatch." })],
};

/** The fork's issue page on the seeded issue, at `address` under it. */
const issuePage = (name: string, address = ""): Region => ({
  name,
  href: async () => `/issues/${(await seedIssue()).key}${address}`,
  prepare: issuePageOn,
  ready: (page) => [
    page.getByRole("navigation", { name: "Issue views" }),
    page.getByRole("combobox", { name: /^Status:/ }),
  ],
  selector: MAIN,
});

export const regions: readonly Region[] = [
  issuePage("issue page, Overview"),
  issuePage("issue page, Progress", "/steps"),
  // The skip link, the status corner and the content panel's frame.
  { ...onInbox, name: "frame", selector: SHELL, exclude: [MAIN, SIDEBAR] },
  { ...onInbox, name: "sidebar", selector: SIDEBAR },
  {
    ...onInbox,
    name: "account menu",
    selector: '[role="menu"]',
    tabStops: "skip",
    open: async (page) => {
      await accountButton(page).click();
      await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
    },
  },
  { ...onAgents, name: "compact header", selector: `${SHELL} > header`, viewport: PHONE },
  {
    ...onAgents,
    name: "navigation drawer",
    selector: '[role="dialog"]',
    viewport: PHONE,
    open: async (page) => {
      await page.getByRole("button", { name: "Menu" }).click();
      await expect(page.getByRole("dialog", { name: "Navigation" })).toBeVisible();
    },
  },
  // The panel's own row, which it draws with the sidebar folded: upstream's Inbox names the page.
  {
    ...onInbox,
    name: "content panel",
    selector: '[data-testid="content-panel"]',
    open: async (page) => {
      await page.locator(SIDEBAR).getByRole("button", { name: "Hide sidebar" }).click();
      await expect(
        page.locator('[data-testid="content-panel"]').getByRole("button", { name: "Show sidebar" })
      ).toBeVisible();
    },
  },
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
  {
    ...onInbox,
    name: "flags dialog",
    selector: '[role="dialog"]',
    open: async (page) => {
      await accountButton(page).click();
      await page.getByRole("menuitem", { name: "Flags" }).click();
      await expect(page.getByRole("dialog", { name: "Flags" })).toBeVisible();
    },
  },
  // The tooltip that names a control's command and its keys.
  {
    ...onInbox,
    name: "key tooltip",
    selector: TOOLTIP,
    tabStops: "skip",
    open: async (page) => {
      await page.locator(SIDEBAR).getByRole("button", { name: "Hide sidebar" }).hover();
      await expect(page.locator(TOOLTIP)).toContainText("Hide sidebar");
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
      await page.routeWebSocket(/\/ws\/live(?:\?|$)/u, async (route) => {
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
  notFoundPage,
  machineLogin,
  // The logins table: each row's Revoke, and its cut text, which is a button.
  machineLoginListed,
  {
    ...machineLogin,
    name: "machine login page with a login looked up",
    prepare: () => seedMachineLogin(null),
    open: lookUpCode,
  },
  signInLookedUp,
  // Nothing here answers it.
  {
    ...machineLoginListed,
    name: "revoke question",
    selector: '[role="alertdialog"]',
    open: async (page) => {
      await revokeButton(page).click();
      await expect(page.getByRole("alertdialog", { name: REVOKE })).toBeVisible();
    },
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
    tabStops: "none",
  },
  {
    name: "issue page fallback",
    href: issueHref("fallback issue"),
    selector: MAIN,
    prepare: hold(ISSUE_CHUNK),
    ready: (page) => [page.locator(`${MAIN} [aria-busy="true"]`)],
    settles: false,
    tabStops: "none",
  },
  issueFrame,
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
    tabStops: "none",
  },
  {
    name: "loading page",
    href: "/",
    selector: ROOT,
    // Never answered, so the sign-in check stays out.
    prepare: hold("**/auth/whoami"),
    ready: (page) => [page.getByRole("status", { name: "Loading Dispatch" })],
    settles: false,
    tabStops: "none",
  },
  connectionErrorPage,
];

/** Regions only a reader nobody signed in sees. */
export const signedOutRegions: readonly Region[] = [
  {
    name: "sign-in page",
    href: "/",
    selector: ROOT,
    ready: (page) => [heading(page, "Make the next decision clear.")],
  },
];

/**
 * The pages the width check reads with a signed-in reader, each at every width without what
 * `hideLeftOut` hides; a page only a signed-out reader sees is read from `signedOutRegions`.
 */
export const forkPages: readonly Region[] = [
  { ...onInbox, name: "Inbox's frame", selector: SHELL },
  issuePage("issue page, Overview"),
  issuePage("issue page, Progress", "/steps"),
  machineLoginListed,
  signInLookedUp,
  notFoundPage,
  issueFrame,
  connectionErrorPage,
];
