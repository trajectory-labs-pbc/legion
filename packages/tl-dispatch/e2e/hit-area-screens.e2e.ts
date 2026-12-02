// Capture only: the machine login page with a cut machine login and an expired sign-in whose four
// lines are cut, and a looked-up sign-in's two consent checkboxes, light and dark at 1280 px.
// The fixtures copy accessibility.e2e.ts's. It seeds, so it is local only.
import type { FakeLauncherCredential } from "../../dispatch/e2e/fake-broker";
import { setLauncherCredentials, setMachineLogins } from "../../dispatch/e2e/fake-broker-helpers";
import type { RecordResponse } from "../../dispatch/web/src/api/types";
import { deployed, expect, type Page, test } from "./test";

const SCHEMES = ["light", "dark"] as const;
const MAIN = '[data-testid="main-content"]';
const CODE = "WXYZ-4321";

test.skip(deployed, "seeds a local stack");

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

function cutSignIn(credentialId: string): FakeLauncherCredential {
  return {
    ...cutLogin(credentialId),
    dispatch_scopes: ["person", "p0", "read-every-build-runner-log-across-the-fleet"],
    expired: true,
    expires_at: new Date(Date.now() - 60_000).toISOString(),
    reason: `the nightly release tool on ${"the shared build runners, ".repeat(4)}for the deploys`,
  };
}

async function shoot(page: Page, name: string, testInfo: { outputPath: (p: string) => string }) {
  await page.evaluate(() => document.fonts.ready);
  for (const colorScheme of SCHEMES) {
    await page.emulateMedia({ colorScheme });
    await page.screenshot({
      animations: "disabled",
      fullPage: true,
      path: testInfo.outputPath(`${name}-1280-${colorScheme}.png`),
    });
  }
}

test("screens: the machine logins with stacked cut lines", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await setLauncherCredentials([cutLogin("cred-cut-1"), cutSignIn("cred-cut-2")]);
  await page.goto("/credentials/machine");
  await expect(page.getByRole("region", { name: "Machine logins" })).toBeVisible();
  await expect(page.locator(MAIN).locator('button[data-slot="truncated-text"]')).toHaveCount(5);
  await shoot(page, "machine-logins-cut-lines", testInfo);
});

test("screens: a looked-up sign-in's consent checkboxes", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const record: RecordResponse = {
    approver: "alice",
    decided: null,
    dispatch_scopes: ["person", "p0"],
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
  await setMachineLogins([{ code: CODE, record }]);
  await page.goto("/credentials/machine");
  await page.getByLabel("Code shown on the machine").fill(CODE);
  await page.getByRole("button", { name: "Look up" }).click();
  await expect(page.getByRole("button", { name: "Approve" })).toBeVisible();
  await expect(page.locator(MAIN).locator('[data-slot="checkbox"]')).toHaveCount(2);
  await shoot(page, "sign-in-consent-checkboxes", testInfo);
});
