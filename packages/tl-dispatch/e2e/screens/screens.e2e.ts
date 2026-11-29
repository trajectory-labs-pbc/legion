// A light and a dark screenshot of every screen the app draws, at 1400 and 600 px, for a design
// review (test-results, which CI uploads). It opens each route of route-marks.ts on the records
// routes.e2e.ts seeds, then the account menu, the palette, the shortcuts sheet and the drawer.
// Skipped: `/replies` and `/credentials/*`, which draw the Inbox; the account menu at 600 px,
// where the sidebar that holds it is in the drawer. Local only: it seeds as the local harness.
import { randomUUID } from "node:crypto";

import { setLiveSessions } from "../../../dispatch/e2e/agents";
import {
  answerAsk,
  baseUrl,
  createAsk,
  createBroadcast,
  createIssue,
  createPriority,
  createProjectDocument,
  e2eAgentToken,
  putArchitectureSource,
  syncArchitectureSource,
} from "../../../dispatch/e2e/api";
import { seedFakeGithub } from "../../../dispatch/e2e/fake-github-helpers";
import { withIssuePage } from "../../../dispatch/e2e/issue-page-option";
import { watchTraffic } from "../../../dispatch/e2e/traffic";
import { AGENT, personOf, readAsPerson, runProject } from "../flows";
import { type Mark, routeMarks, type Seeded } from "../route-marks";
import { deployed, expect, type Page, runName, test } from "../test";

const WIDTHS = [1400, 600] as const;
const SCHEMES = ["light", "dark"] as const;
const SKIPPED = new Set(["/replies", "/credentials/*"]);

/** The records routes.e2e.ts seeds in the local mode. */
async function seed(page: Page): Promise<Seeded & { local: { broadcast: string } }> {
  const login = await personOf(page);
  const { machine_code_page: machineLogin } = await readAsPerson<{ machine_code_page: boolean }>(
    page,
    "/api/v1/credentials/capabilities"
  );
  const run = runName.toLowerCase();
  const { name: projectName } = await runProject(login);
  const issueTitle = `${runName} screens issue`;
  const issue = await createIssue({ project: runName, title: issueTitle }, AGENT);
  const options = [{ label: "Ship" }];
  await createAsk(issue.key, { options, question: `${runName} Which release path?` }, AGENT);
  const answered = await createAsk(issue.key, { options, question: `${runName} Ship?` }, AGENT);
  await answerAsk(answered.id, { expected_edited_at: null, selected: ["Ship"] }, { login });
  const priority = await createPriority({ owner: login, title: `${runName} Ship it` }, AGENT);
  const documentName = `${runName} Rollout notes`;
  const document = await createProjectDocument(
    runName,
    { content: "# Rollout\n\nThe mirror moves after the ledger.\n", name: documentName },
    AGENT
  );
  const session = randomUUID();
  const machine = `machine-${run}`;
  await setLiveSessions([
    { capabilities: ["aside"], machine_id: machine, session_id: session, title: session },
  ]);
  const artifactName = `${run}-notes.txt`;
  const form = new FormData();
  form.append("name", artifactName);
  form.append("actor", JSON.stringify({ kind: "session", id: session }));
  form.append("file", new Blob(["screens\n"], { type: "text/plain" }), artifactName);
  const upload = await fetch(new URL(`/api/v1/agents/${session}/artifacts`, baseUrl), {
    body: form,
    headers: { Authorization: `Bearer ${e2eAgentToken}` },
    method: "POST",
  });
  expect(upload.ok, `upload: ${upload.status}`).toBe(true);
  const { artifact } = (await upload.json()) as { artifact: { slug: string } };
  const broadcast = await createBroadcast({
    body: "screens",
    delivery: "aside",
    session_ids: [session],
  });
  const repo = "legion/screens";
  const files = { "platform.md": "---\ntitle: Platform\n---\nEverything that runs.\n" };
  await seedFakeGithub({ [repo]: { contents: "read", files, installation_id: 101 } });
  await putArchitectureSource(runName, { branch: "main", repo });
  await syncArchitectureSource(runName, repo);
  return {
    person: login,
    project: runName,
    projectName,
    issue: issue.key,
    issueTitle,
    priority: priority.id,
    document: document.artifact.slug,
    documentName,
    session,
    artifact: artifact.slug,
    artifactName,
    machine,
    machineLogin,
    missingBroadcast: randomUUID(),
    missingPage: `/${run}-no-such-page`,
    local: { broadcast: broadcast.id },
  };
}

function locate(page: Page, mark: Mark) {
  if ("text" in mark) return page.getByText(mark.text);
  const { role, ...options } = mark;
  return page.getByRole(role, { ...options, exact: true });
}

/** The screen's name in a file name: its route's words. */
const screenName = (path: string) =>
  path === "/"
    ? "inbox"
    : path === "/*"
      ? "not-found"
      : path
          .replace(/[^a-z]+/gi, "-")
          .slice(1)
          .toLowerCase();

/** Opens `href` at `width` and waits until `mark` shows and the page's requests settle. A page
 *  whose requests do not settle in 6 s is still taken, and named in the test's annotations. */
async function open(page: Page, href: string, mark: Mark, width: number): Promise<void> {
  await page.setViewportSize({ height: 900, width });
  const traffic = watchTraffic(page);
  await page.goto(href);
  await expect.soft(locate(page, mark).first(), `${href}: its mark`).toBeVisible();
  const until = Date.now() + 6000;
  while (!traffic.quietFor(500) && Date.now() < until) await page.waitForTimeout(100);
  if (!traffic.quietFor(500)) {
    test.info().annotations.push({ type: "unsettled", description: href });
    console.log(`unsettled after 6 s: ${href} at ${width} px`);
  }
  await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
}

/** The page as it shows, in light and in dark. */
async function shoot(page: Page, name: string, width: number): Promise<void> {
  for (const colorScheme of SCHEMES) {
    await page.emulateMedia({ colorScheme });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.screenshot({
      animations: "disabled",
      fullPage: true,
      path: test.info().outputPath(`${name}-${width}-${colorScheme}.png`),
    });
  }
}

const INBOX: Mark = { level: 1, name: "Inbox", role: "heading" };

/** The overlays, each opened on the Inbox, and the widths it is taken at. */
const STATES: readonly {
  name: string;
  widths: readonly number[];
  open: (page: Page) => Promise<void>;
}[] = [
  {
    name: "account-menu",
    widths: [1400],
    open: async (page) => {
      await page.getByRole("button", { name: /^Signed in as / }).click();
      await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
    },
  },
  {
    name: "command-palette",
    widths: WIDTHS,
    open: async (page) => {
      await page.keyboard.press("Control+k");
      await expect(page.getByRole("dialog", { name: "Search" })).toBeVisible();
    },
  },
  {
    name: "shortcuts-sheet",
    widths: WIDTHS,
    open: async (page) => {
      await page.locator('[data-testid="main-content"]').focus();
      await page.keyboard.press("?");
      await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
    },
  },
  {
    name: "navigation-drawer",
    widths: [600],
    open: async (page) => {
      await page.getByRole("button", { name: "Menu" }).click();
      await expect(page.getByRole("dialog", { name: "Navigation" })).toBeVisible();
    },
  },
];

test("a light and a dark screenshot of every screen, at 1400 and 600 px", async ({ page }) => {
  test.skip(deployed, "It seeds through the local harness's fakes.");
  test.setTimeout(600_000);
  const seeded = await seed(page);
  for (const [path, entry] of Object.entries(routeMarks(seeded))) {
    if (SKIPPED.has(path)) continue;
    if (path === "/credentials/machine" && !seeded.machineLogin) continue;
    for (const width of WIDTHS) {
      await open(page, entry.href, entry.mark, width);
      await shoot(page, screenName(path), width);
    }
  }
  for (const state of STATES) {
    for (const width of state.widths) {
      await open(page, "/", INBOX, width);
      await state.open(page);
      await shoot(page, state.name, width);
    }
  }
  // The new Inbox, which the palette turns on, and the new issue page, each kept from here on.
  await open(page, "/", INBOX, 1400);
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: "Search" }).fill("preview");
  await page.getByRole("option", { name: "Preview the new Inbox" }).click();
  await expect(page.getByRole("navigation", { name: "Inbox views" })).toBeVisible();
  await withIssuePage(page.context(), seeded.person);
  const issueMark: Mark = { name: seeded.issueTitle, role: "heading" };
  const views: Mark = { name: "Inbox views", role: "navigation" };
  for (const width of WIDTHS) {
    await open(page, "/", views, width);
    await shoot(page, "inbox-preview", width);
    await open(page, `/issues/${seeded.issue}`, issueMark, width);
    await shoot(page, "issue-outline", width);
  }
});
