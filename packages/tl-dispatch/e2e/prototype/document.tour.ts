// The prototype's document surface: a long document's read view, with its type scale, a list, a
// quote, a table, highlighted code with its bar, and its outline where the record keeps the text
// at least 640 px beside it or its Contents menu where it does not, photographed at the phone,
// tablet and laptop widths. At 1280 px the margin is open, which leaves no room for the outline,
// until the last stop hides it.
import { randomBytes } from "node:crypto";
import { createProject, createProjectDocument } from "../../../dispatch/e2e/api";
import { expect, type Page, test } from "../test";
import { expectHeaderFits } from "./header-fit";
import type { TourSurface } from "./tour-stop";

const AGENT = { as: "agent" } as const;

/** The widths the read view changes at: a phone, the header's 768 px and the margin's 1280 px. */
const WIDTHS = [390, 768, 1280] as const;

const DOCUMENT = [
  "How a release goes from a green build to every machine, and how to stop one.",
  "",
  "## Before you start",
  "",
  "Check that the build is green and that nobody else is releasing.",
  "",
  "- The build on `main` passed every check.",
  "- The release channel is quiet.",
  "  - A release in progress posts its number there.",
  "",
  "> Release on a Tuesday morning, so a bad build meets a full team.",
  "",
  "## Cutting the release",
  "",
  "Tag the build, then let the pipeline take it.",
  "",
  "```ts",
  "// Tags the build and waits for the pipeline to take it.",
  'const tag = await release.tag({ build: 4182, channel: "stable" });',
  "await release.waitFor(tag, { timeoutMs: 600_000 });",
  "```",
  "",
  "### Where it goes first",
  "",
  "| Wave | Machines | Wait |",
  "| --- | ---: | ---: |",
  "| Canary | 12 | 30 min |",
  "| Early | 240 | 2 h |",
  "| Everyone | 4,100 | — |",
  "",
  "## Stopping a release",
  "",
  "Stop the pipeline, then roll the waves back in reverse order.",
  "",
  "1. Pause the pipeline.",
  "2. Roll back the latest wave.",
  "3. Post the build number in the release channel.",
].join("\n");

/** The read view has drawn its text: the title, the highlighted code and the table. */
async function drawn(page: Page): Promise<void> {
  const view = page.getByTestId("document-read-view");
  await expect(view).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Release guide" })).toBeVisible();
  await expect(view.locator("pre code .token").first()).toBeAttached();
  await expect(view.locator("article table")).toBeAttached();
}

/** The least width the outline leaves the text, and the text's measure where there is room. */
const LEAST = 640;
const MEASURE = 720;

/** The outline is beside the text where the record has room for both, and the text keeps at
 *  least 640 px; elsewhere the header holds the Contents menu. The record's width is attached to
 *  the run, so a failure here names the room the record had. */
async function outlined(page: Page, beside: boolean): Promise<void> {
  const record = await page.locator('[data-slot="record-view"]').boundingBox();
  await test.info().attach(`record width, outline ${beside ? "beside" : "elsewhere"}`, {
    body: JSON.stringify({ record: record?.width, viewport: page.viewportSize()?.width }),
    contentType: "application/json",
  });
  const outline = page.getByRole("navigation", { name: "Outline" });
  const contents = page.getByRole("button", { name: "Contents" });
  if (beside) {
    await expect(outline).toBeVisible();
    await expect(outline.getByRole("button")).toHaveText([
      "Before you start",
      "Cutting the release",
      "Where it goes first",
      "Stopping a release",
    ]);
    await expect(contents).toBeHidden();
    const text = await page.getByTestId("document-read-view").locator("article").boundingBox();
    expect(
      text?.width,
      "the outline leaves the text at least its least width"
    ).toBeGreaterThanOrEqual(LEAST);
    expect(text?.width, "the text keeps its measure at most").toBeLessThanOrEqual(MEASURE);
  } else {
    await expect(outline).toBeHidden();
    await expect(contents).toBeVisible();
  }
  await expectHeaderFits(page);
}

export const tour: TourSurface = {
  name: "document",
  seed: async () => {
    const key = `D${randomBytes(4).toString("hex").slice(0, 7).toUpperCase()}`;
    await createProject({ default_assignee: "alice", key, name: "Release" }, AGENT);
    const document = await createProjectDocument(key, { content: DOCUMENT, name: "Release guide" });
    const path = `/projects/${key}/documents/${document.artifact.slug}`;
    return [
      {
        name: "reading",
        path,
        widths: WIDTHS,
        // At 1280 px the open margin leaves the text no room for the outline beside it.
        ready: async (page) => {
          await drawn(page);
          await outlined(page, false);
        },
      },
      {
        // Where the outline has no room, it is the header's Contents menu.
        name: "contents",
        path,
        widths: [390, 768],
        ready: drawn,
        open: async (page) => {
          await page.getByRole("button", { name: "Contents" }).click();
          await expect(page.getByRole("menuitem")).toHaveCount(4);
        },
      },
      {
        // An address that names a heading opens at it.
        name: "at-heading",
        path: `${path}#where-it-goes-first`,
        widths: [1280],
        ready: async (page) => {
          await drawn(page);
          await expect(page.getByRole("heading", { name: "Where it goes first" })).toBeInViewport();
        },
      },
      {
        // With the margin hidden the record has room, and the outline stands beside the text. The
        // margin stays hidden for the rest of this browser's visit, so this stop is the last.
        name: "outline",
        path,
        widths: [1280],
        ready: async (page) => {
          await drawn(page);
          await outlined(page, false);
        },
        open: async (page) => {
          await page.getByRole("button", { name: "Hide margin" }).click();
          await outlined(page, true);
        },
      },
    ];
  },
};
