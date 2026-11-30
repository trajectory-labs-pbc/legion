// The search palette's tour: the palette open over the Inbox, with a word's results narrowed by a
// Project chip. Seeded on the local stack: a project whose issues and comment hold the word.
import { randomBytes } from "node:crypto";

import { createComment, createIssue, createProject } from "../../../dispatch/e2e/api";
import { expect, type Page, runName } from "../test";
import { expectHeaderFits } from "./header-fit";
import type { TourStop, TourSurface } from "./tour-stop";

const AGENT = { as: "agent" } as const;
// The person the project's issues go to: an agent's credential acts for no person.
const PERSON = "alice";
const WORD = "sextant";

/** Opens the palette by its key, searches the word and narrows it to `project` with a chip, picked
 *  from the Filter button. */
async function openPalette(page: Page, project: string): Promise<void> {
  await page.locator("body").focus();
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Search" });
  const search = page.getByRole("combobox", { name: "Search" });
  await expect(search).toBeFocused();
  await search.fill(WORD);
  await expect(dialog.getByRole("option").first()).toBeVisible();
  await dialog.getByRole("button", { name: "Filter" }).click();
  await dialog.getByRole("button", { name: "Project" }).click();
  await dialog.getByRole("button", { exact: true, name: project }).click();
  await expect(
    dialog.getByRole("button", { name: `Remove the filter Project is ${project}` })
  ).toBeVisible();
  await expect(dialog.getByRole("option").filter({ hasText: "Calibrate the" })).toBeVisible();
}

export const tour: TourSurface = {
  name: "search",
  async seed(): Promise<TourStop[]> {
    const project = `S${randomBytes(5).toString("hex").slice(0, 9).toUpperCase()}`;
    await createProject(
      { default_assignee: PERSON, key: project, name: `${runName} survey` },
      AGENT
    );
    await createIssue(
      {
        force: true,
        project,
        spec: `# Survey\n\nCheck the ${WORD} against the horizon before each reading.\n`,
        title: `Calibrate the ${WORD} before the survey`,
      },
      AGENT
    );
    const drift = await createIssue(
      { force: true, project, title: `Readings drift after the ${WORD} moved` },
      AGENT
    );
    await createComment(
      drift.key,
      { body: `The ${WORD} was knocked off its stand on Tuesday; every reading since is 2° high.` },
      AGENT
    );
    return [
      {
        name: "palette",
        path: "/",
        ready: async (page) => {
          await expect(page.getByRole("heading", { level: 1, name: "Inbox" })).toBeVisible();
          await expectHeaderFits(page);
        },
        open: (page) => openPalette(page, project),
      },
    ];
  },
};
