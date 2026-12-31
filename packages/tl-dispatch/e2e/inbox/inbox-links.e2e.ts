// Check `inbox-links`: each URL form of the Inbox (the parity file's region 1) opens the view and
// the row that it names. INB-16 is not here: the fork changes the default grouping on purpose.
import { randomUUID } from "node:crypto";

import { displayChoice, openDisplayMenu, shutDisplayMenu } from "../../../dispatch/e2e/filters";
import { inboxSearchBox, pressDone } from "../../../dispatch/e2e/inbox-filter";
import { inboxPane, inboxRow, selectRow } from "../../../dispatch/e2e/inbox-pane";
import { chooseView } from "../../../dispatch/e2e/inbox-view";
import { ROOT } from "../../../dispatch/e2e/threads-order";
import { expectQueriesSettled, watchApiRequests } from "../../../dispatch/e2e/traffic";
import { runName } from "../test";
import {
  backToSettings,
  expectOpen,
  focusPage,
  inboxHeading,
  main,
  openSettings,
  row,
  search,
} from "./page";
import { expect, test } from "./seed";

const CREDENTIAL = "LEDGER_API_KEY";

test("INB-1 / opens the Inbox page, with its heading and each kind of row", async ({
  inbox,
  page,
}) => {
  const [credential, ...rows] = await Promise.all([
    inbox.credentialRequest(CREDENTIAL),
    inbox.ask("withOptions", "Ship the ledger today?"),
    inbox.ask("oneChoice", "Where does the canary run?"),
    inbox.ask("severalChoices", "Which platforms get the build?"),
    inbox.ask("noOptions", "What should the release note say?"),
    inbox.approval(),
    inbox.decisionInDocument(),
    inbox.unreadThread(ROOT, ["One hour."]),
  ]);
  await inbox.open();
  await expect(inboxHeading(page)).toBeVisible();
  for (const seeded of rows) await expect(row(main(page), seeded)).toBeVisible();
  if (credential) {
    await expect(
      page.getByRole("region", { name: "Credential requests" }).getByText(CREDENTIAL)
    ).toBeVisible();
  }
});

test("INB-2 /credentials/<anything> opens the Inbox, and /credentials/machine its own page", async ({
  inbox,
  page,
}) => {
  const ask = await inbox.ask("withOptions", "Rotate the ledger key?");
  await page.goto("/credentials/request");
  await expect(inboxHeading(page)).toBeVisible();
  await expect(row(main(page), ask)).toBeVisible();
  await page.goto("/credentials/machine");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Inbox");
});

test("INB-3 /replies lands on the Inbox's threads, with no history entry of its own", async ({
  inbox,
  page,
}) => {
  const [ask, thread] = await Promise.all([
    inbox.ask("withOptions", "Hold the mirror?"),
    inbox.unreadThread("Does the mirror replay on a cold start?", ["Yes."]),
  ]);
  const traffic = watchApiRequests(page);
  // Settled first, so the goto cuts off no read of the settings page.
  await expectQueriesSettled(page, traffic, () => openSettings(page));
  await page.goto("/replies");
  await expect(row(main(page), thread)).toBeVisible();
  await expect(page).toHaveURL((url) => url.pathname === "/");
  expect(search(page).get("type")).toBe("reply");
  await expectQueriesSettled(page, traffic, () => expect(row(main(page), thread)).toBeVisible());
  await expect(row(main(page), ask)).toHaveCount(0);
  await backToSettings(page);
});

test("INB-4 /answers opens the Inbox's Done, with the reader's answers", async ({
  inbox,
  page,
}) => {
  const answered = await inbox.answered("Ship the canary first?");
  await page.goto("/answers");
  await expect.poll(() => search(page).get("show")).toBe("done");
  await expect(main(page).getByText(answered.text).first()).toBeVisible();
});

test("INB-5 ?item= selects the ask it names and shows it in the reading pane", async ({
  inbox,
  page,
}) => {
  const [first] = await inbox.asks(2, "Which lease moves");
  await inbox.open({ item: first.id });
  await expectOpen(page, first);
  await expect(
    page
      .getByRole("region", { name: "Selected question" })
      .getByText(first.text)
      .filter({ visible: true })
      .first()
  ).toBeVisible();
  expect(search(page).get("item")).toBe(first.id);
});

test("INB-6 an ?item= the list does not hold selects the first row and writes its id", async ({
  inbox,
  page,
}) => {
  const [, newer] = await inbox.asks(2, "Which mirror replays");
  await inbox.open({ item: randomUUID() });
  await expectOpen(page, newer);
  await expect.poll(() => search(page).get("item")).toBe(newer.id);
});

test("INB-7 an ?item= in the folded Snoozed band opens the band and selects the row", async ({
  inbox,
  page,
}) => {
  const snoozed = async () => {
    const later = await inbox.ask("withOptions", "Move the clock later?");
    await inbox.snooze(later.id);
    return later;
  };
  const [, later] = await Promise.all([
    inbox.ask("withOptions", "Keep the retry budget?"),
    snoozed(),
  ]);
  await inbox.open({ item: later.id });
  await expect(main(page).getByRole("button", { name: /^Snoozed/ })).toHaveAttribute(
    "aria-expanded",
    "true"
  );
  await expectOpen(page, later);
});

test("INB-8 ?item= stays unread while the list is empty or its read failed", async ({
  inbox,
  page,
}) => {
  const missing = randomUUID();
  const traffic = watchApiRequests(page);
  // An empty list: this test's project holds no row yet.
  await inbox.open({ item: missing });
  await expectQueriesSettled(page, traffic, () => expect(inboxHeading(page)).toBeVisible());
  expect(search(page).get("item")).toBe(missing);
  // A failed read, of a project that holds a row.
  await inbox.ask("withOptions", "Replay the whole ledger?");
  await page.route(
    (url) => url.pathname === "/api/v1/inbox",
    (route) => route.fulfill({ status: 500 })
  );
  await inbox.open({ item: missing });
  await expect(page.getByText("Could not load your inbox.")).toBeVisible();
  expect(search(page).get("item")).toBe(missing);
});

test("INB-9 a selection replaces the history entry, so Back leaves the Inbox in one step", async ({
  inbox,
  page,
}) => {
  const [first, second, third, fourth] = await inbox.asks(4, "Which window replays");
  await openSettings(page);
  await inbox.open();
  await expectOpen(page, fourth);
  await focusPage(page);
  for (const next of [third, second, first]) {
    await page.keyboard.press("j");
    await expectOpen(page, next);
    await expect.poll(() => search(page).get("item")).toBe(next.id);
  }
  await backToSettings(page);
});

test("INB-10 ?agent= lists that agent's asks alone, with no thread row", async ({
  inbox,
  page,
}) => {
  const agent = randomUUID();
  const [own, others, thread] = await Promise.all([
    inbox.ask("withOptions", "Ship from this session?", agent),
    inbox.ask("withOptions", "Ship from the other session?", randomUUID()),
    inbox.unreadThread("Who owns the mirror?", ["The ledger team."]),
  ]);
  const traffic = watchApiRequests(page);
  await inbox.open({ agent });
  await expectQueriesSettled(page, traffic, () => expect(row(main(page), own)).toBeVisible());
  await expect(row(main(page), others)).toHaveCount(0);
  await expect(row(main(page), thread)).toHaveCount(0);
  // The same project without `agent` lists both.
  await inbox.open();
  await expect(row(main(page), others)).toBeVisible();
  await expect(row(main(page), thread)).toBeVisible();
});

test("INB-11 ?section=needs-you keeps the asks waiting on the reader, not snoozed, and no thread", async ({
  inbox,
  page,
}) => {
  const snoozedAsk = async () => {
    const ask = await inbox.ask("withOptions", "Approve the clock change?");
    await inbox.snooze(ask.id);
    return ask;
  };
  const [waiting, snoozed, thread] = await Promise.all([
    inbox.ask("withOptions", "Approve the lease change?"),
    snoozedAsk(),
    inbox.unreadThread("When does the mirror catch up?", ["By noon."]),
  ]);
  const traffic = watchApiRequests(page);
  await inbox.open({ section: "needs-you" });
  await expectQueriesSettled(page, traffic, () => expect(row(main(page), waiting)).toBeVisible());
  // The Snoozed band starts folded, so its row is never drawn: the snoozed ask has no band at all.
  await expect(main(page).getByRole("button", { name: /^Snoozed/ })).toHaveCount(0);
  await expect(row(main(page), snoozed)).toHaveCount(0);
  await expect(row(main(page), thread)).toHaveCount(0);
});

test("INB-12 ?q= fills the search box and filters by its first 1000 characters", async ({
  inbox,
  page,
}) => {
  // With the run's name before it, the longest question Dispatch takes: 1000 characters.
  const words = "the ledger window ".repeat(60).slice(0, 1000 - `${runName} ?`.length);
  const [long, other] = await Promise.all([
    inbox.ask("withOptions", `${words}?`),
    inbox.ask("withOptions", "Close the mirror window?"),
  ]);
  // Past the first 1000 characters the text matches nothing, and the list ignores it.
  expect(long.text).toHaveLength(1000);
  const query = `${long.text}${"z".repeat(200)}`;
  await inbox.open({ q: query });
  await expect(inboxSearchBox(page)).toHaveValue(query);
  // Both rows come from one read, which the shown row proves has landed.
  await expect(row(main(page), long)).toBeVisible();
  await expect(row(main(page), other)).toHaveCount(0);
});

test("INB-13 ?assignee= lists the reader's own, a person's, everyone's or nobody's questions", async ({
  inbox,
  page,
}) => {
  const mine = await inbox.ask("withOptions", "Mine to answer?");
  const reader = await inbox.reader();
  const traffic = watchApiRequests(page);
  const listed = async (assignee: string[], shows: boolean) => {
    const query = new URLSearchParams({ project: await inbox.project() });
    for (const value of assignee) query.append("assignee", value);
    await page.goto(`/?${query}`);
    // Every step settles before the next one navigates: a goto that cuts off a read still in
    // flight can leave it with no finished or failed event, and then the page never goes quiet.
    await expectQueriesSettled(page, traffic, () => expect(inboxHeading(page)).toBeVisible());
    await expect(row(main(page), mine)).toHaveCount(shows ? 1 : 0);
  };
  await listed([], true);
  await listed([`  ${reader.toUpperCase()} `], true);
  await listed(["everyone"], true);
  await listed(["unassigned"], false);
  await listed([`nobody-${randomUUID()}@example.com`], false);
  // A repeated value is one: any change writes the address with it once.
  await listed([reader, reader], true);
  await chooseView(page, "Sort by", "urgency");
  await expect.poll(() => search(page).get("sort")).toBe("urgency");
  expect(search(page).getAll("assignee")).toEqual([reader]);
});

test("INB-14 Done writes ?show=done, and pressing it again takes it away", async ({
  inbox,
  page,
}) => {
  const ask = await inbox.ask("withOptions", "Dismissed view?");
  await inbox.open();
  await expect(row(main(page), ask)).toBeVisible();
  await pressDone(page, "done");
  await expect.poll(() => search(page).get("show")).toBe("done");
  await expect(row(main(page), ask)).toHaveCount(0);
  await pressDone(page, "inbox");
  await expect.poll(() => search(page).has("show")).toBe(false);
  await expect(row(main(page), ask)).toBeVisible();
});

test("INB-15 ?sort= takes each sort, and Newest first, the default, leaves the address", async ({
  inbox,
  page,
}) => {
  await inbox.ask("withOptions", "Sort the queue?");
  for (const value of ["assignee", "priority", "project", "type", "urgency"]) {
    await inbox.open({ sort: value });
    const menu = await openDisplayMenu(page);
    await expect(displayChoice(menu, "Sort by", value)).toBeChecked();
    await shutDisplayMenu(page);
  }
  await chooseView(page, "Sort by", "newest");
  await expect.poll(() => search(page).has("sort")).toBe(false);
});

test("INB-17 the filter lists read comma lists and repeats, drop unknown words, and write one list", async ({
  inbox,
  page,
}) => {
  await inbox.ask("withOptions", "Filter the queue?");
  const project = await inbox.project();
  await page.goto(`/?project=${project}&priority=P1,bogus&priority=P0&urgency=&type=question`);
  await expect(inboxHeading(page)).toBeVisible();
  // Any change writes the whole address again.
  await chooseView(page, "Sort by", "urgency");
  await expect.poll(() => search(page).get("sort")).toBe("urgency");
  expect(search(page).get("priority")).toBe("P1,P0");
  expect(search(page).getAll("priority")).toHaveLength(1);
  expect(search(page).has("urgency")).toBe(false);
  expect(search(page).get("type")).toBe("question");
  expect(search(page).get("project")).toBe(project);
});

test("INB-18 a search, sort, group or show change replaces the history entry", async ({
  inbox,
  page,
}) => {
  await inbox.ask("withOptions", "Group the queue?");
  await openSettings(page);
  await inbox.open();
  await expect(inboxHeading(page)).toBeVisible();
  await inboxSearchBox(page).fill("queue");
  await expect.poll(() => search(page).get("q")).toBe("queue");
  await chooseView(page, "Sort by", "urgency");
  await expect.poll(() => search(page).get("sort")).toBe("urgency");
  await chooseView(page, "Group by", "type");
  await expect.poll(() => search(page).get("group")).toBe("type");
  await shutDisplayMenu(page);
  await pressDone(page, "done");
  await expect.poll(() => search(page).get("show")).toBe("done");
  await backToSettings(page);
});

test("INB-19 a plain / leaves every field at its default out of the address", async ({
  inbox,
  page,
}) => {
  const ask = await inbox.ask("withOptions", "Plain address?");
  const fields = () => [...search(page).keys()].filter((key) => key !== "item");
  await page.goto("/");
  await expect(row(main(page), ask)).toBeVisible();
  expect(fields()).toEqual([]);
  await chooseView(page, "Sort by", "urgency");
  await expect.poll(fields).toEqual(["sort"]);
  await chooseView(page, "Sort by", "newest");
  await expect.poll(fields).toEqual([]);
});

test("INB-20 an answer's row links to its owner's page, and its pane to the ask's own page", async ({
  inbox,
  page,
}) => {
  const answered = await inbox.answered("Answer and open?");
  await page.goto("/answers");
  const answer = inboxRow(page, answered.id);
  await expect(answer.getByRole("link", { name: new RegExp(answered.issue) })).toHaveAttribute(
    "href",
    `/issues/${answered.issue}`
  );
  await selectRow(page, answered.id);
  await inboxPane(page).getByRole("link", { exact: true, name: "Open page" }).click();
  await expect(page).toHaveURL((url) => url.pathname.startsWith(`/issues/${answered.issue}/`));
  await expect(page).toHaveURL((url) => url.pathname.includes(answered.id));
});
