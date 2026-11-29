// The Settings tour: the page's top, its agent tokens, and the machine logins page. Seeded on the
// local stack, signed in as alice: two agent tokens of hers, and, where the run's server reads the
// fake broker, a machine login of hers and a service's.
import { mintAgentToken } from "../../../dispatch/e2e/api";
import type { FakeLauncherCredential } from "../../../dispatch/e2e/fake-broker";
import { setLauncherCredentials } from "../../../dispatch/e2e/fake-broker-helpers";
import { usesFakeBroker } from "../../../dispatch/e2e/harness-broker";
import { expect, type Page, runName } from "../test";
import { expectHeaderFits } from "./header-fit";
import type { TourStop, TourSurface } from "./tour-stop";

const PERSON = "alice";
const TOKENS = [`${runName} release laptop`, `${runName} build runner`];

/** Alice's laptop's login and the Legion daemon's, as the broker lists them to her. */
function machineLogins(): FakeLauncherCredential[] {
  const issued = new Date(Date.now() - 3_600_000).toISOString();
  const expires = new Date(Date.now() + 7 * 86_400_000).toISOString();
  return [
    {
      approved_by: PERSON,
      credential_id: `${runName.toLowerCase()}-laptop`,
      expired: false,
      expires_at: expires,
      host: "alice-laptop",
      issued_at: issued,
      listedFor: PERSON,
      person: null,
      service: null,
      subject: null,
    },
    {
      approved_by: "",
      credential_id: `${runName.toLowerCase()}-daemon`,
      expired: false,
      expires_at: expires,
      host: "legion-system/legion-daemon",
      issued_at: issued,
      listedFor: PERSON,
      person: null,
      service: "legion-daemon",
      subject: "system:serviceaccount:legion-system:legion-daemon",
    },
  ];
}

/** The rows of `list` that hold `text`: a table's rows, or below 768 px the list's lines. */
const rowsWith = (list: ReturnType<Page["getByRole"]>, text: string) =>
  list.getByRole("row").or(list.getByRole("listitem")).filter({ hasText: text });

async function settingsReady(page: Page): Promise<void> {
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  const tokens = page.getByRole("region", { name: "Agent tokens" });
  for (const name of TOKENS) await expect(rowsWith(tokens, name)).toHaveCount(1);
  await expectHeaderFits(page);
}

/** Scrolls the section `name` to the top of the page's scroll box, for its picture. */
async function showSection(page: Page, name: string): Promise<void> {
  await page.getByRole("region", { name }).evaluate((section) => {
    section.scrollIntoView({ block: "start" });
  });
}

export const tour: TourSurface = {
  name: "settings",
  async seed(): Promise<TourStop[]> {
    for (const name of TOKENS) await mintAgentToken(name, PERSON);
    if (usesFakeBroker) await setLauncherCredentials(machineLogins());
    return [
      { name: "top", path: "/settings", ready: settingsReady },
      {
        name: "agent-tokens",
        path: "/settings",
        ready: settingsReady,
        open: (page) => showSection(page, "Agent tokens"),
      },
      {
        name: "machine-logins",
        path: "/credentials/machine",
        ready: async (page) => {
          await expect(
            page.getByRole("heading", { exact: true, level: 1, name: "Machine logins" })
          ).toBeVisible();
          const logins = page.getByRole("region", { name: "Machine logins" });
          await expect(logins).toBeVisible();
          if (usesFakeBroker) {
            await expect(rowsWith(logins, "alice-laptop")).toHaveCount(1);
          }
          await expectHeaderFits(page);
        },
        open: (page) => showSection(page, "Machine logins"),
      },
    ];
  },
};
