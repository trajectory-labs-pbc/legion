// Capture only: the screenshots a design review of the sidebar, the account menu and the machine
// login page reads, light and dark (test-results, which CI uploads). It checks only that each
// state is drawn before it is taken.
import { randomBytes } from "node:crypto";

import { createAsk, createProject } from "../../dispatch/e2e/api";
import type { FakeLauncherCredential } from "../../dispatch/e2e/fake-broker";
import { setLauncherCredentials, setMachineLogins } from "../../dispatch/e2e/fake-broker-helpers";
import { ACCOUNT, AGENT, personOf, runIssue } from "./flows";
import { expect, type Page, test } from "./test";

const SCHEMES = ["light", "dark"] as const;
const WIDE = { width: 1440, height: 900 };
const PHONE = { width: 375, height: 812 };
const SMALL_PHONE = { width: 360, height: 800 };
const MACHINE_CODE = "WXYZ-4321";
const SIGN_IN_CODE = "SIGN-4321";
// A real credential id is a UUID.
const UUID_ID = "3f6c2a9e-8b1d-4e7a-9c25-71d0b4e8a6f3";

async function shoot(page: Page, name: string, outputPath: (name: string) => string) {
  await page.evaluate(() => document.fonts.ready);
  for (const colorScheme of SCHEMES) {
    await page.emulateMedia({ colorScheme });
    await page.screenshot({
      animations: "disabled",
      path: outputPath(`${name}-${colorScheme}.png`),
    });
  }
  await page.emulateMedia({ colorScheme: "light" });
}

const login = (credential_id: string, host: string): FakeLauncherCredential => ({
  approved_by: "alice",
  credential_id,
  dispatch_scopes: null,
  expired: false,
  expires_at: new Date(Date.now() + 60 * 60_000).toISOString(),
  host,
  issued_at: new Date(Date.now() - 10 * 60_000).toISOString(),
  listedFor: "alice",
  person: null,
  reason: "",
  service: null,
  subject: null,
});

test("the sidebar, the account menu and the machine login page", async ({ page }, testInfo) => {
  const out = (name: string) => testInfo.outputPath(name);
  const issue = await runIssue(page, "screens issue");
  await createAsk(
    issue,
    { options: [{ label: "Ship" }], question: "Ship the release today?" },
    AGENT
  );
  // Two projects with one name, which show their keys in their rows.
  const owner = await personOf(page);
  for (let index = 0; index < 2; index += 1) {
    const key = `S${randomBytes(4).toString("hex").slice(0, 6).toUpperCase()}`;
    await createProject({ key, name: "Payments", default_assignee: owner }, AGENT);
  }
  await setLauncherCredentials([
    login("cred-devbox", "devbox-3.example.com"),
    login("cred-laptop", "laptop-7.example.com"),
    login(UUID_ID, "build-2.example.com"),
  ]);
  const pending = (record_id: string, dispatch_scopes: string[] | null, reason: string) => ({
    approver: "alice",
    decided: null,
    dispatch_scopes,
    enrollment: null,
    expires_at: new Date(Date.now() + 60 * 60_000).toISOString(),
    identifiers: ["worker-7.example.com"],
    kind: "launcher_credential" as const,
    lifetime_seconds: 900,
    reason,
    record_id,
    requested_at: new Date().toISOString(),
    rules_version: "v3",
    session: { enrollment: null, request: null },
    service: null,
    state: "pending" as const,
  });
  await setMachineLogins([
    { code: MACHINE_CODE, record: pending("record-machine-login", null, "") },
    { code: SIGN_IN_CODE, record: pending("record-sign-in", ["person"], "the release tool") },
  ]);

  // 1. The sidebar on the Inbox: the app's name in the name row, and no footer.
  await page.setViewportSize(WIDE);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Inbox" })).toBeVisible();
  await expect(page.getByText("Ship the release today?").first()).toBeVisible();
  await expect(page.getByRole("link", { name: /^Payments/ })).toHaveCount(2);
  await shoot(page, "1-sidebar-1440", out);

  // 2. The account menu open.
  const account = page.getByRole("button", ACCOUNT);
  await account.click();
  await expect(page.getByRole("menuitem", { name: "Flags" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
  await shoot(page, "2-account-menu-1440", out);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  // Escape gives the trigger the focus back; the next shot is about the project row.
  await account.blur();

  // 3. A project row hovered: its key's tooltip. The two "Payments" rows show their keys.
  await page.getByRole("link", { name: / run/ }).first().hover();
  await expect(page.locator('[data-slot="tooltip-content"]')).toBeVisible();
  await shoot(page, "3-project-tooltip-1440", out);
  await page.mouse.move(800, 10);

  // 4. The machine login page: Machines marked, the h1, its two sections.
  await page.goto("/credentials/machine");
  await expect(page.getByRole("heading", { level: 1, name: "Machine logins" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Live logins" })).toBeVisible();
  await expect(page.getByText("cred-devbox").first()).toBeVisible();
  // The account menu's own code, not its stand-in.
  await expect(account).toBeVisible();
  await shoot(page, "4-machine-logins-1440", out);

  // 5. After a lookup: the login's card under "Log in a machine".
  await page.getByLabel("Code shown on the machine").fill(MACHINE_CODE);
  await page.getByRole("button", { name: "Look up" }).click();
  await expect(page.getByRole("button", { name: "Approve" })).toBeVisible();
  await page.getByRole("button", { name: "Look up" }).blur();
  await shoot(page, "5-machine-login-looked-up-1440", out);

  // 5b. A Dispatch sign-in looked up: its scopes to tick, in the same card.
  await page.getByLabel("Code shown on the machine").fill(SIGN_IN_CODE);
  await page.getByRole("button", { name: "Look up" }).click();
  await expect(page.getByRole("checkbox", { name: "Act as you" })).toBeVisible();
  await page.getByRole("button", { name: "Look up" }).blur();
  await shoot(page, "5b-sign-in-looked-up-1440", out);

  // 6. The revoke question open on a row.
  const revoke = (credential: string) =>
    page
      .getByRole("row")
      .filter({ hasText: credential })
      .getByRole("button", { name: /^Revoke / })
      .click();
  await revoke("cred-devbox");
  await expect(page.getByRole("alertdialog")).toContainText("cred-devbox.");
  await shoot(page, "6-revoke-question-1440", out);
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);

  // 9. Narrow: the revoke question on the login whose credential id is a UUID.
  await page.setViewportSize(PHONE);
  await revoke(UUID_ID);
  await expect(page.getByRole("alertdialog")).toContainText(`${UUID_ID}.`);
  await shoot(page, "9-revoke-uuid-375", out);
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);

  // 9b. The same question at 360 px, where the id splits inside its block.
  await page.setViewportSize(SMALL_PHONE);
  await revoke(UUID_ID);
  await expect(page.getByRole("alertdialog")).toContainText(`${UUID_ID}.`);
  await shoot(page, "9b-revoke-uuid-360", out);
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);

  // 7. Narrow: the top bar, then the drawer open. The phone Inbox draws its own header, so this
  // is the machine login page.
  await page.setViewportSize(PHONE);
  await page.goto("/credentials/machine");
  await expect(page.getByRole("heading", { level: 1, name: "Machine logins" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
  await shoot(page, "7a-top-bar-375", out);
  await page.getByRole("button", { name: "Menu" }).click();
  const drawer = page.getByRole("dialog", { name: "Navigation" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("button", ACCOUNT)).toBeVisible();
  await shoot(page, "7b-drawer-375", out);
  await page.keyboard.press("Escape");

  // 8. The shortcuts sheet, with no subtitle.
  await page.setViewportSize(WIDE);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Inbox" })).toBeVisible();
  await page.locator('[data-testid="main-content"]').focus();
  await page.keyboard.press("?");
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
  await shoot(page, "8-shortcuts-sheet-1440", out);
});
