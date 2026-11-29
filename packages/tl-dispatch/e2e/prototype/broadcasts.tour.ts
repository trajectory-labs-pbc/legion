// The prototype's broadcasts surface: the Broadcasts list, a peek at one broadcast, that
// broadcast's page, whose three recipients answered, failed and are still waiting, and the Agents
// page's composer, with the toast of a send it made.
import { randomUUID } from "node:crypto";
import { type FakeSession, setLiveSessions } from "../../../dispatch/e2e/agents";
import { createBroadcast, replyToMessageDelivery } from "../../../dispatch/e2e/api";
import { expect, type Page } from "../test";
import type { TourSurface } from "./tour-stop";

function session(title: string, dir: string): FakeSession {
  return {
    capabilities: ["aside", "btw", "steer"],
    dir,
    machine_id: "build-box-2",
    session_id: randomUUID(),
    title,
  };
}

const ROLLOUT = [
  "Before Friday's release, report on **your area**:",
  "",
  "- what is still open,",
  "- what blocks you,",
  "- and what you need from a person.",
].join("\n");

/** Selects the Planner and the Indexer on the Agents page, and no other agent. A row's box shows
 *  once a selection exists (LR6), so with none, `x` on the first row starts one. */
async function selectTwo(page: Page) {
  const box = (title: string) => page.getByRole("checkbox", { name: `Select ${title}` });
  if (!(await box("Planner").isVisible())) {
    await page.keyboard.press("j");
    await page.keyboard.press("x");
  }
  await box("Planner").setChecked(true);
  await box("Indexer").setChecked(true);
  await box("Runbook writer").setChecked(false);
}

/** The Agents page's composer with two agents selected and a draft, and the toast of one made
 *  broadcast. Dispatch's answer to the first send is held until the second is composed, so the
 *  page stays when it lands, as it does for a reader already writing the next one. */
async function composeOverASend(page: Page) {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/broadcasts", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    await held;
    return route.fallback();
  });
  const message = page.getByRole("combobox", { name: "Broadcast message" });
  try {
    await selectTwo(page);
    await message.fill("Pause new merges until the deploy finishes.");
    await page.getByRole("button", { name: "Send to 2" }).click();
    await selectTwo(page);
    await message.fill("Reply with what you are on, and what blocks you.");
  } finally {
    release();
  }
  const toast = page.getByTestId("notice");
  await expect(toast).toContainText("Sent to 2 agents");
  await expect(toast.getByRole("link", { name: "Open" })).toBeVisible();
  // The pointer on the toast holds it (TO2), so it is still there when the shots are taken.
  await toast.getByText("Sent to 2 agents").hover();
  await expect(page.getByRole("region", { name: "Sends" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Send to 2" })).toBeVisible();
  await page.unroute("**/api/v1/broadcasts");
}

/** The list once its rows show. */
async function listReady(page: Page) {
  await expect(page.getByRole("link", { name: "Broadcasts", exact: true })).toHaveAttribute(
    "aria-current",
    "page"
  );
  await expect(page.getByRole("link", { name: /Before Friday's release/ })).toBeVisible();
}

export const tour: TourSurface = {
  name: "broadcasts",
  seed: async () => {
    const planner = session("Planner", "/workspaces/planner");
    const writer = session("Runbook writer", "/workspaces/docs");
    const indexer = session("Indexer", "/workspaces/search");
    await setLiveSessions([planner, writer, indexer]);
    await createBroadcast({
      body: "Pause new merges until the deploy finishes.",
      delivery: "btw",
      session_ids: [planner.session_id, indexer.session_id],
    });
    const sent = await createBroadcast({
      body: ROLLOUT,
      delivery: "aside",
      session_ids: [planner.session_id, writer.session_id, indexer.session_id],
    });
    const copyOf = (sessionId: string) => {
      const recipient = sent.recipients?.find((each) => each.session_id === sessionId);
      if (recipient === undefined) throw new Error(`the broadcast did not reach ${sessionId}`);
      return recipient.message.id;
    };
    await replyToMessageDelivery(
      copyOf(planner.session_id),
      { attempt: 1, body: "Two issues left, both in review. Nothing blocks me." },
      { id: planner.session_id, kind: "session" }
    );
    await replyToMessageDelivery(
      copyOf(writer.session_id),
      { attempt: 1, error: "the session's pane closed before it read the message" },
      { id: writer.session_id, kind: "session" }
    );
    return [
      { name: "list", path: "/agents/broadcasts", ready: listReady },
      {
        name: "peek",
        path: `/agents/broadcasts?item=${sent.id}`,
        ready: async (page) => {
          await listReady(page);
          await expect(page.getByTestId("broadcast-peek")).toBeVisible();
        },
      },
      {
        name: "broadcast",
        path: `/agents/broadcasts/${sent.id}`,
        ready: async (page) => {
          await expect(
            page.getByRole("heading", { level: 1, name: "Broadcast to 3 agents" })
          ).toBeVisible();
          await expect(page.getByTestId("broadcast-recipient")).toHaveCount(3);
          await expect(page.getByText("Two issues left, both in review.")).toBeVisible();
        },
      },
      {
        name: "composer",
        path: "/agents",
        ready: async (page) => {
          await expect(page.getByRole("heading", { level: 1, name: "Agents" })).toBeVisible();
          // A row's box is hidden until a selection exists, so the row's link is what shows.
          await expect(page.getByRole("link", { name: /^Indexer / })).toBeVisible();
        },
        open: composeOverASend,
      },
    ];
  },
};
