// The prototype's broadcasts surface: the Broadcasts list, a peek at one broadcast, and that
// broadcast's page, whose three recipients answered, failed and are still waiting.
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

/** The list once its rows show. */
async function listReady(page: Page) {
  await expect(page.getByRole("heading", { level: 1, name: "Broadcasts" })).toBeVisible();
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
    ];
  },
};
