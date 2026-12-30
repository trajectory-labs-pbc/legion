// The issue page with its flag on (tests/parity/issue.md). The seed writes the daemon's step records,
// which only the local stack takes.
import {
  createAsk,
  createComment,
  createIssue,
  createIssueArtifact,
  getIssue,
  patchIssue,
} from "../../../dispatch/e2e/api";
import {
  barAction,
  composer,
  documentEditor,
  selectEditorText,
} from "../../../dispatch/e2e/editor";
import { navigateInApp } from "../../../dispatch/e2e/sends";
import { deployed, expect, type Page, test } from "../test";
import { currentView, openIssue, part } from "./page";
import { seedIssue } from "./seed";

test.skip(deployed, "the seed writes step records, which a deployed Dispatch refuses");

/** The keys of the sub-issues that show, from the top. */
const subIssues = (page: Page) =>
  part(page, "Sub-issues")
    .getByRole("link", { name: /PAY-\d/ })
    .evaluateAll((links) => links.map((link) => /PAY-\d+/.exec(link.textContent ?? "")?.[0]));

test("ISS-1 the open sub-issues come first, nearest their end at the top, and the done ones fold", async ({
  page,
}) => {
  const { key } = await seedIssue();
  await openIssue(page, key);
  await expect(part(page, "Sub-issues")).toContainText("2 of 7 done");
  expect(await subIssues(page)).toEqual(["PAY-5", "PAY-8", "PAY-4", "PAY-3", "PAY-7"]);
  await part(page, "Sub-issues").getByRole("button", { name: /Done/ }).click();
  await expect.poll(() => subIssues(page)).toHaveLength(7);
});

test("ISS-2 a question that waits on the reader is answered where it stands, and leaves", async ({
  page,
}) => {
  const { key } = await seedIssue();
  await openIssue(page, key);
  const questions = part(page, "Questions for you");
  await questions.getByRole("button", { name: /How long should a payment key/ }).click();
  await questions.getByText("24 hours").click();
  await questions.getByRole("button", { exact: true, name: "Answer" }).click();
  await expect(questions.getByText("How long should a payment key")).toHaveCount(0);
  await expect(questions.getByText("Who signs off")).toBeVisible();
});

test("ISS-3 each property is changed in its row, and stays changed", async ({ page }) => {
  const { key } = await seedIssue();
  await openIssue(page, key);
  await page.getByRole("combobox", { name: /^Priority:/ }).click();
  await page.getByRole("option", { name: "P0" }).click();
  await page.getByRole("button", { name: "Add due date" }).click();
  await page.getByLabel("Due date", { exact: true }).fill("2031-10-14");
  await page.keyboard.press("Enter");
  await page.getByRole("combobox", { name: /^Labels:/ }).click();
  await page.getByPlaceholder("Labels…").fill("payments");
  await page.getByRole("option", { name: "Create “payments”" }).click();
  await page.keyboard.press("Escape");
  await expect
    .poll(async () => {
      const { priority, due_date, labels } = await getIssue(key);
      return { due_date, labels: [...(labels ?? [])].sort(), priority };
    })
    .toEqual({
      due_date: "2031-10-14",
      labels: ["checkout", "payments", "reliability"],
      priority: 0,
    });
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Priority: P0" })).toBeVisible();
});

test("ISS-4 E edits the title in place: Escape puts it back, Enter saves it", async ({ page }) => {
  const { key } = await seedIssue();
  await openIssue(page, key);
  // The spec's own heading is an h1 too.
  const title = page.getByRole("heading", { level: 1 }).first();
  await page.keyboard.press("e");
  await page.getByLabel("Issue title").fill("Never");
  await page.keyboard.press("Escape");
  await expect(title).toHaveText("Retry card payments without charging twice");
  await page.keyboard.press("e");
  await page.getByLabel("Issue title").fill("Charge once");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await getIssue(key)).title).toBe("Charge once");
  await expect(title).toHaveText("Charge once");
});

test("ISS-5 a press on a highlighted passage opens its comments in the panel", async ({ page }) => {
  const { key } = await seedIssue();
  await openIssue(page, `${key}/spec`);
  await expect(page.getByRole("tab", { name: "Properties" })).toHaveAttribute(
    "aria-selected",
    "true"
  );
  await part(page, "Spec").locator("[data-mark-kind=comment]").click();
  // Upstream's comments draw a Comments tab of their own under the panel's.
  await expect(page.getByRole("tab", { name: "Comments" }).first()).toHaveAttribute(
    "aria-selected",
    "true"
  );
  await expect(page.getByText("Does this also cover a second browser tab?")).toBeVisible();
});

for (const [address, view, name] of [
  ["children", "Overview", "Sub-issues"],
  ["spec", "Overview", "Spec"],
  ["steps", "Progress", "Tasks"],
  ["verification", "Progress", "Checks"],
] as const) {
  test(`ISS-6 upstream's /${address} opens ${view} at ${name}`, async ({ page }) => {
    const { key } = await seedIssue();
    await openIssue(page, `${key}/${address}`);
    await expect(currentView(page)).toHaveText(view);
    await expect(part(page, name).getByRole("heading", { exact: true, name })).toBeInViewport();
  });
}

test("ISS-7 T and a letter open the part upstream's tab held", async ({ page }) => {
  const { key } = await seedIssue();
  await openIssue(page, key);
  await page.keyboard.press("t");
  await page.keyboard.press("e");
  await expect(currentView(page)).toHaveText("Progress");
  await page.keyboard.press("t");
  await page.keyboard.press("h");
  await expect(currentView(page)).toHaveText("Overview");
  await expect(page).toHaveURL(new RegExp(`/issues/${key}/children$`));
});

test("ISS-8 on a phone the whole record scrolls as one, and nothing scrolls sideways", async ({
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 390 });
  const { key } = await seedIssue();
  await openIssue(page, key);
  await part(page, "Spec").getByText("How we know it works").scrollIntoViewIfNeeded();
  await expect(page.getByRole("navigation", { name: "Issue views" })).not.toBeInViewport();
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(sideways).toBe(0);
});

test("ISS-9 with the flag off the page is upstream's", async ({ page }) => {
  const { key } = await seedIssue();
  await page.goto(`/issues/${key}/children`);
  await expect(page.getByTestId("issue-header")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Issue views" })).toHaveCount(0);
});

/** Dispatch refuses each `method` write of `path` from here on. */
async function refuse(page: Page, method: string, path: string, error: string): Promise<void> {
  await page.route(`**/api/v1/${path}`, (route) =>
    route.request().method() === method
      ? route.fulfill({ json: { code: "INPUT", error }, status: 400 })
      : route.fallback()
  );
}

test("ISS-10 comments still work on the spec after another document was open", async ({ page }) => {
  const { key } = await seedIssue();
  const marks = part(page, "Spec").locator("[data-proof=comment]");
  await openIssue(page, key);
  await expect(marks).toHaveCount(1);
  const views = page.getByRole("navigation", { name: "Issue views" });
  await views.getByRole("link", { name: "Files" }).click();
  await page
    .getByRole("link", { name: /timeouts/ })
    .first()
    .click();
  await expect(documentEditor(page)).toContainText("The slowest bank answers");
  await views.getByRole("link", { name: "Progress" }).click();
  await page.getByRole("button", { name: "Plan" }).click();
  await expect(documentEditor(page)).toContainText("Store the key beside the basket");
  await page.getByRole("button", { name: "Verification" }).click();
  await expect(documentEditor(page)).toHaveCount(1);
  await expect(documentEditor(page)).toContainText("Three presses");
  await views.getByRole("link", { name: "Overview" }).click();
  await expect(marks).toHaveCount(1);
  await expect(documentEditor(page)).toHaveAttribute("contenteditable", "true");
  // Near the top of the spec: the selection focuses the editor, which scrolls its top into view.
  await selectEditorText(page, "presses Pay again");
  await barAction(page, "Comment");
  await expect(composer(page)).toBeVisible();
  await expect(marks).toHaveCount(2);
  await composer(page).getByLabel("Comment").press("Escape");
  await expect(composer(page)).toHaveCount(0);
  await expect(marks).toHaveCount(1);
});

for (const [role, quote] of [
  ["plan", "beside the basket"],
  ["verification", "one charge"],
] as const) {
  test(`ISS-10 comments work on the ${role}, which Files opens in the same place`, async ({
    page,
  }) => {
    const { key } = await seedIssue();
    await openIssue(page, `${key}/steps`);
    const views = page.getByRole("navigation", { name: "Issue views" });
    const marks = documentEditor(page).locator("[data-proof=comment]");
    const commentAndCancel = async () => {
      await expect(currentView(page)).toHaveText("Progress");
      await expect(documentEditor(page)).toHaveCount(1);
      await expect(documentEditor(page)).toHaveAttribute("contenteditable", "true");
      await selectEditorText(page, quote);
      await barAction(page, "Comment");
      await expect(marks).toHaveCount(1);
      await composer(page).getByLabel("Comment").press("Escape");
      await expect(composer(page)).toHaveCount(0);
      await expect(marks).toHaveCount(0);
    };
    await page.getByRole("button", { name: new RegExp(`^${role}$`, "i") }).click();
    await commentAndCancel();
    await views.getByRole("link", { name: "Files" }).click();
    await page
      .getByRole("link", { name: new RegExp(`^${role}`) })
      .first()
      .click();
    await commentAndCancel();
  });
}

test("ISS-11 a refused title says so with Retry, and Escape puts the saved one back", async ({
  page,
}) => {
  const { key } = await seedIssue();
  await openIssue(page, key);
  await refuse(page, "PATCH", `issues/${key}`, "No.");
  await page.keyboard.press("e");
  await page.getByLabel("Issue title").fill("Charge once");
  await page.keyboard.press("Enter");
  const alert = page.getByRole("alert").filter({ hasText: "Could not save the title." });
  await expect(alert.getByRole("button", { name: "Retry" })).toBeVisible();
  await page.keyboard.press("e");
  await page.keyboard.press("Escape");
  await expect(alert).toHaveCount(0);
  await page.keyboard.press("e");
  await page.getByLabel("Issue title").fill("Charge once");
  await page.keyboard.press("Enter");
  await expect(alert).toBeVisible();
  await page.unroute(`**/api/v1/issues/${key}`);
  await alert.getByRole("button", { name: "Retry" }).click();
  await expect.poll(async () => (await getIssue(key)).title).toBe("Charge once");
  await expect(alert).toHaveCount(0);
});

test("ISS-12 a refused parent, route or release says why", async ({ page }) => {
  const { key } = await seedIssue();
  await openIssue(page, key);
  await refuse(page, "PATCH", `issues/${key}`, "That parent is its own sub-issue.");
  await refuse(page, "DELETE", `issues/${key}/claim`, "No.");
  await page.getByRole("button", { name: "More properties" }).click();
  await page.getByRole("button", { name: "None, set parent issue" }).click();
  await page.getByLabel("Parent", { exact: true }).fill("PAY-4");
  await page.getByRole("button", { name: "Save parent" }).click();
  await expect(page.getByRole("alert")).toContainText("That parent is its own sub-issue.");
  await page.getByRole("button", { name: /^Messages default to/ }).click();
  await page.getByLabel("Message route").fill("role:payments");
  await page.getByRole("button", { name: "Save route" }).click();
  await expect(page.getByRole("alert")).toContainText("Could not save the message route.");
  await page.getByRole("button", { name: "Release" }).click();
  await expect(page.getByText("Could not release the issue.").first()).toBeVisible();
});

test("ISS-13 a refused pick says so though another field was refused before it", async ({
  page,
}) => {
  const { key } = await seedIssue();
  await openIssue(page, key);
  await page.route("**/api/v1/issues/**", (route) =>
    route.request().method() === "GET"
      ? route.fallback()
      : route.fulfill({ json: { code: "INPUT", error: "Not that person." }, status: 400 })
  );
  await page.getByRole("combobox", { name: /^Priority:/ }).click();
  await page.getByRole("option", { name: "P0" }).click();
  await expect(page.getByText("Could not save the priority.").first()).toBeVisible();
  await page.getByRole("combobox", { name: /^Assignee:/ }).click();
  await page.getByRole("option", { name: "No assignee" }).click();
  await expect(page.getByText("Not that person.").first()).toBeVisible();
});

test("ISS-14 a field's key puts the properties back in the panel, and so does T O", async ({
  page,
}) => {
  const { key } = await seedIssue();
  await openIssue(page, key);
  const comments = page.getByRole("tab", { name: "Comments" }).first();
  const properties = page.getByRole("tab", { name: "Properties" });
  await comments.click();
  await expect(comments).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Escape");
  await part(page, "Sub-issues").getByRole("heading", { name: "Sub-issues" }).click();
  await page.keyboard.press("s");
  await expect(properties).toHaveAttribute("aria-selected", "true");
  const list = await page.getByRole("listbox").boundingBox();
  const trigger = await page.getByRole("combobox", { name: /^Status:/ }).boundingBox();
  expect(Math.abs((list?.x ?? 0) - (trigger?.x ?? 0))).toBeLessThan(24);
  await page.keyboard.press("Escape");
  await comments.click();
  await part(page, "Sub-issues").getByRole("heading", { name: "Sub-issues" }).click();
  await page.keyboard.press("t");
  await page.keyboard.press("o");
  await expect(page.getByRole("button", { name: "People" })).toHaveAttribute(
    "aria-expanded",
    "true"
  );
  await expect(page.getByRole("button", { name: "People" })).toBeInViewport();
});

test("ISS-15 an inherited priority is made the issue's own at the same level", async ({ page }) => {
  const { children } = await seedIssue();
  const child = children[2] as string;
  await openIssue(page, child);
  await page.getByRole("combobox", { name: "Priority: P1" }).click();
  await page.getByRole("option", { name: "P1" }).click();
  await expect.poll(async () => (await getIssue(child)).priority).toBe(1);
});

test("ISS-16 a slow issue shows its frame, then boxes", async ({ page }) => {
  const { key } = await seedIssue();
  let answer = () => {};
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  // The read's address carries a query.
  const isIssue = (url: URL) => url.pathname === `/api/v1/issues/${key}`;
  await page.route(isIssue, async (route) => {
    await held;
    await route.fallback();
  });
  const opened = openIssue(page, key);
  const loading = page.getByRole("heading", { level: 1, name: `Loading ${key}` });
  await expect(loading).toBeAttached();
  await expect(page.locator("main [data-slot=skeleton]").first()).toBeVisible();
  answer();
  await opened;
  await expect(loading).toHaveCount(0);
});

test("ISS-17 the decisions' address shows the decisions, with none made yet", async ({ page }) => {
  const { key } = await seedIssue();
  await openIssue(page, key);
  await expect(part(page, "Decisions")).toHaveCount(0);
  await page.keyboard.press("t");
  await page.keyboard.press("d");
  await expect(part(page, "Decisions")).toBeInViewport();
});

test("ISS-18 an address followed again lands again", async ({ page }) => {
  const { key } = await seedIssue();
  await openIssue(page, `${key}/children`);
  const heading = part(page, "Sub-issues").getByRole("heading", { name: "Sub-issues" });
  await expect(heading).toBeInViewport();
  await part(page, "Spec").getByText("How we know it works").hover();
  await page.mouse.wheel(0, 3000);
  await expect(heading).not.toBeInViewport();
  await page.keyboard.press("t");
  await page.keyboard.press("h");
  await expect(heading).toBeInViewport();
});

test("ISS-19 back in a view, the reader is where they left it", async ({ page }) => {
  await page.setViewportSize({ height: 500, width: 1280 });
  const { key } = await seedIssue();
  await openIssue(page, key);
  const last = part(page, "Spec").getByText("Run the bank simulator");
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport();
  const views = page.getByRole("navigation", { name: "Issue views" });
  await views.getByRole("link", { name: "Files" }).click();
  await page
    .getByRole("link", { name: /timeouts/ })
    .first()
    .click();
  await expect(documentEditor(page)).toContainText("The slowest bank answers");
  await views.getByRole("link", { name: "Overview" }).click();
  await expect(last).toBeInViewport();
});

test("ISS-20 the checks' address opens the verification where it marks no checks", async ({
  page,
}) => {
  await seedIssue();
  const { key } = await createIssue(
    { project: "PAY", spec: "# Spec", title: "No checks" },
    { as: "agent" }
  );
  await createIssueArtifact(
    key,
    { content: "# Verification\n\nRead by hand.\n", name: "verification.md" },
    { as: "agent" }
  );
  await openIssue(page, `${key}/verification`);
  await expect(page.getByText("Read by hand.")).toBeInViewport();
});

test("ISS-21 the threads' address of upstream's outline page opens the conversation", async ({
  page,
}) => {
  const { key } = await seedIssue();
  await openIssue(page, `${key}/threads`);
  await expect(currentView(page)).toHaveText("Discussion");
  await expect(page.getByText("The key is stored with the basket.")).toBeVisible();
});

test("ISS-22 a pull request in a sub-issue's row opens the pull request", async ({
  context,
  page,
}) => {
  await context.route("https://github.com/**", (route) => route.fulfill({ body: "Pull request" }));
  const { key } = await seedIssue();
  await openIssue(page, key);
  const opened = page.waitForEvent("popup");
  await part(page, "Sub-issues").getByRole("link", { name: "#431" }).click();
  await expect(await opened).toHaveURL("https://github.com/acme/checkout/pull/431");
  await expect(page).toHaveURL(new RegExp(`/issues/${key}$`));
  // The row's own link covers its words, so the press goes to the place, not to the element.
  await part(page, "Sub-issues").getByText("Waits on PAY-4").click({ force: true });
  await expect(page).toHaveURL(/\/issues\/PAY-3$/);
});

test("ISS-23 Done closes the issue, and a status picked on a closed one reopens it", async ({
  page,
}) => {
  await seedIssue();
  const { key } = await createIssue({ project: "PAY", title: "On its own" }, { as: "agent" });
  await openIssue(page, key);
  await page.keyboard.press("s");
  await page.getByRole("option", { name: "Done" }).click();
  await expect(page.getByText("This issue is closed.").first()).toBeVisible();
  await page.getByRole("combobox", { name: "Status: Done" }).click();
  await page.getByRole("option", { name: "Todo" }).click();
  await expect(page.getByText("This issue is closed.")).toHaveCount(0);
  await expect.poll(async () => (await getIssue(key)).status).toBe("todo");
});

test("ISS-24 decisions that do not load say so", async ({ page }) => {
  const { key } = await seedIssue();
  await page.route(`**/api/v*/issues/${key}/decisions*`, (route) =>
    route.fulfill({ json: { code: "INPUT", error: "No." }, status: 400 })
  );
  await openIssue(page, key);
  await expect(part(page, "Decisions").getByRole("button", { name: /retry/i })).toBeVisible();
});

test("ISS-25 Done picked while the title is still being saved closes the issue after it", async ({
  page,
}) => {
  await seedIssue();
  const { key } = await createIssue({ project: "PAY", title: "On its own" }, { as: "agent" });
  await openIssue(page, key);
  const saved: string[] = [];
  let answer = () => {};
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route(`**/api/v1/issues/${key}`, async (route) => {
    if (route.request().method() !== "PATCH") return route.fallback();
    const input: { title?: string } = route.request().postDataJSON();
    saved.push(Object.keys(input).join());
    if (input.title !== undefined) await held;
    return route.fallback();
  });
  await page.keyboard.press("e");
  await page.getByLabel("Issue title").fill("Charge once");
  await page.getByRole("combobox", { name: /^Status:/ }).click();
  await expect.poll(() => saved).toEqual(["title"]);
  await page.getByRole("option", { name: "Done" }).click();
  await expect(page.getByRole("combobox", { name: "Status: Done" })).toBeVisible();
  answer();
  await expect(page.getByText("This issue is closed.").first()).toBeVisible();
  const { status, title } = await getIssue(key);
  expect({ status, title }).toEqual({ status: "done", title: "Charge once" });
});

test("ISS-26 Reopen pressed twice sends one write", async ({ page }) => {
  await seedIssue();
  const { key } = await createIssue({ project: "PAY", title: "On its own" }, { as: "agent" });
  await openIssue(page, key);
  await page.keyboard.press("s");
  await page.getByRole("option", { name: "Done" }).click();
  const reopen = page.getByRole("button", { name: "Reopen" });
  await expect(reopen).toBeEnabled();
  let sent = 0;
  let answer = () => {};
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route(`**/api/v1/issues/${key}`, async (route) => {
    if (route.request().method() !== "PATCH") return route.fallback();
    sent += 1;
    await held;
    return route.fallback();
  });
  // The presses of a fast double click: with no time between them no render could turn it off.
  await reopen.dblclick({ delay: 40 });
  answer();
  await expect(page.getByText("This issue is closed.")).toHaveCount(0);
  // A second write would wait for the first, and go out as it lands.
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
  expect(sent).toBe(1);
  expect((await getIssue(key)).status).toBe("backlog");
});

test("ISS-27 a check that failed after it passed at the same commit shows as failed", async ({
  page,
}) => {
  const { key } = await seedIssue();
  // The local stack reads no repository, so no result of its own stands at a commit.
  await page.route(`**/api/v*/issues/${key}/results*`, async (route) => {
    const response = await route.fetch();
    const read = await response.json();
    const [check] = read.checks;
    const [pass] = check.results;
    const at = (verdict: string, created_at: string) => ({
      ...pass,
      commit_stands: { answer: "at_basis" },
      created_at,
      id: crypto.randomUUID(),
      verdict,
    });
    check.pass_stands = { answer: "yes" };
    check.results = [at("fail", "2026-12-02T00:00:00Z"), at("pass", "2026-12-01T00:00:00Z")];
    await route.fulfill({ json: read, response });
  });
  await openIssue(page, `${key}/verification`);
  const check = part(page, "Checks")
    .getByRole("listitem")
    .filter({ hasText: "Three presses under a 30 second delay" });
  await expect(check.getByText("Failed")).toBeVisible();
});

test("ISS-28 an issue that holds the most labels takes no other, and says why", async ({
  page,
}) => {
  await seedIssue();
  const labels = Array.from({ length: 20 }, (_, index) => `area-${index + 1}`);
  const { key } = await createIssue(
    { labels, project: "PAY", title: "Full of labels" },
    { as: "agent" }
  );
  await openIssue(page, key);
  let sent = 0;
  await page.route(`**/api/v1/issues/${key}`, (route) => {
    if (route.request().method() === "PATCH") sent += 1;
    return route.fallback();
  });
  await page.getByRole("combobox", { name: /^Labels:/ }).click();
  await expect(page.getByText("20 at most. Take one out first.")).toBeVisible();
  await page.getByPlaceholder("Labels…").fill("one more");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  expect(sent).toBe(0);
  await page.getByRole("combobox", { name: /^Labels:/ }).click();
  await page.getByRole("option", { exact: true, name: "area-1" }).click();
  await page.getByPlaceholder("Labels…").fill("one more");
  await page.getByRole("option", { name: "Create “one more”" }).click();
  await page.keyboard.press("Escape");
  await expect
    .poll(async () => [...((await getIssue(key)).labels ?? [])].sort())
    .toEqual([...labels.slice(1), "one more"].sort());
});

test("ISS-29 closing an issue with open sub-issues asks what to do with them, with the comments open", async ({
  page,
}) => {
  const { key } = await seedIssue();
  await openIssue(page, key);
  const comments = page.getByRole("tab", { name: "Comments" }).first();
  await comments.click();
  await expect(comments).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: "Search" }).fill("close issue");
  await page.getByRole("option", { name: /^Close issue/ }).click();
  const question = page.getByRole("dialog", { name: `Move ${key} to Done?` });
  await expect(question).toBeVisible();
  await question.getByRole("button", { exact: true, name: "Cancel" }).click();
  await expect(question).toHaveCount(0);
  expect((await getIssue(key)).status).toBe("in_progress");
});

test("ISS-30 on a narrow window the button that opens the comments says so", async ({ page }) => {
  await page.setViewportSize({ height: 844, width: 900 });
  const { key } = await seedIssue();
  await openIssue(page, key);
  await page.getByRole("button", { name: "Open or close comments" }).click();
  await expect(page.getByRole("complementary", { name: "Comments" })).toBeVisible();
});

test("ISS-31 the address of a comment keeps what is open while it finds its place", async ({
  page,
}) => {
  const { key } = await seedIssue();
  const comment = await createComment(key, { body: "Ship it on Monday." }, { as: "agent" });
  await openIssue(page, key);
  await page.getByRole("button", { name: "More properties" }).click();
  const more = page.getByRole("button", { name: "None, set parent issue" });
  await expect(more).toBeVisible();
  const asked = Promise.withResolvers<void>();
  const answer = Promise.withResolvers<void>();
  await page.route(`**/api/v1/comments/${comment.id}`, async (route) => {
    asked.resolve();
    await answer.promise;
    await route.continue();
  });
  await navigateInApp(page, `/issues/${key}/comments/${comment.id}`);
  await asked.promise;
  await expect(more).toBeVisible();
  await expect(currentView(page)).toHaveText("Overview");
  answer.resolve();
  await expect(currentView(page)).toHaveText("Discussion");
  await expect(more).toBeVisible();
});

test("ISS-32 a sub-issue's age counts to now on a page left open", async ({ page }) => {
  const { children, key } = await seedIssue();
  await openIssue(page, key);
  const row = part(page, "Sub-issues").getByRole("listitem").filter({ hasText: children[5] });
  await expect(row).toContainText("now");
  await page.clock.setFixedTime(Date.now() + 200 * 60_000);
  await patchIssue(children[5] ?? "", { status: "todo" }, { as: "agent" });
  await expect(row).toContainText("3h");
});

test("ISS-33 an emptied title is refused in its field, which stays to be filled", async ({
  page,
}) => {
  const { key } = await seedIssue();
  await openIssue(page, key);
  await page.keyboard.press("e");
  const field = page.getByLabel("Issue title");
  await field.fill("");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Title is required.")).toBeVisible();
  await field.fill("Charge once");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await getIssue(key)).title).toBe("Charge once");
});

for (const [window, width] of [
  ["a wide", 1440],
  ["a narrow", 900],
] as const) {
  test(`ISS-34 the address of a comment on a document opens it beside its words, on ${window} window`, async ({
    page,
  }) => {
    await page.setViewportSize({ height: 844, width });
    const { key } = await seedIssue();
    const comment = await createComment(
      key,
      {
        anchor: { artifact: "spec", quote: "keeps it until the basket changes" },
        body: "Say what a change is.",
      },
      { as: "agent" }
    );
    await openIssue(page, `${key}/comments/${comment.id}`);
    await expect(currentView(page)).toHaveText("Overview");
    const comments = page.getByRole("complementary", { name: "Comments" });
    const card = comments.locator(`[data-margin-item="${comment.id}"]`);
    await expect(card).toBeInViewport();
    await expect(card).toHaveAttribute("aria-current", "true");
    // The tabs name the comments where the panel is a column; over the page they have a head.
    await expect(comments.getByRole("button", { name: "Close" })).toHaveCount(width < 1024 ? 1 : 0);
    await expect(
      documentEditor(page).getByText("keeps it until the basket changes")
    ).toBeInViewport();
  });
}

test("ISS-35 in the column the comments keep the line under the questions, and lose the drawer's handle", async ({
  page,
}) => {
  const { key } = await seedIssue();
  await createAsk(
    key,
    {
      anchor: { artifact: "spec", quote: "Refunds keep their own flow" },
      question: "Do refunds stay out?",
    },
    { as: "agent" }
  );
  await openIssue(page, key);
  await page.getByRole("tab", { name: "Comments" }).first().click();
  const comments = page.getByRole("complementary", { name: "Comments" });
  await expect(comments.getByText("Do refunds stay out?")).toBeVisible();
  await expect(comments.locator("hr:not([aria-label])")).toBeVisible();
  await expect(comments.locator('hr[aria-label="Resize margin"]')).toBeHidden();
});

test("ISS-36 the first sub-issue done on a page left open stays folded while others are open", async ({
  page,
}) => {
  await seedIssue();
  const { key } = await createIssue({ project: "PAY", title: "Split me" }, { as: "agent" });
  await openIssue(page, key);
  await expect(part(page, "Sub-issues")).toHaveCount(0);
  const add = (title: string) =>
    createIssue({ parent: key, project: "PAY", title }, { as: "agent" });
  const first = await add("Finish first");
  await add("Finish later");
  await expect(part(page, "Sub-issues")).toContainText("0 of 2 done");
  await patchIssue(first.key, { status: "done" }, { as: "agent" });
  await expect(part(page, "Sub-issues")).toContainText("1 of 2 done");
  await expect(part(page, "Sub-issues").getByRole("button", { name: /Done/ })).toHaveAttribute(
    "aria-expanded",
    "false"
  );
});
