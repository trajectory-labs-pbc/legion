// The prototype's machines surface: the Machines list, a peek at one machine, and that machine's
// page with its two tmux servers drawn. The machine is upstream's drawn-machine seed, beside two
// more machines so the list has rows to compare.
import { randomUUID } from "node:crypto";
import { setLiveSessions } from "../../../dispatch/e2e/agents";
import {
  DRAW_HOST,
  drawnMachineSessions,
  machineSession,
  onePaneLayout,
  tmuxPlace,
} from "../../../dispatch/e2e/machines";
import { expect, type Page } from "../test";
import type { TourSurface } from "./tour-stop";

/** The list once its rows show. */
async function listReady(page: Page) {
  await expect(page.getByRole("heading", { level: 1, name: "Machines" })).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(DRAW_HOST) }).first()).toBeVisible();
}

export const tour: TourSurface = {
  name: "machines",
  seed: async () => {
    const now = Date.now();
    await setLiveSessions([
      ...drawnMachineSessions(now),
      machineSession(randomUUID(), "Indexer", {
        dir: "/workspaces/search",
        host: "build-box-2",
        lastSeen: now - 40_000,
        place: tmuxPlace({
          layout: onePaneLayout(3),
          pane_id: "%3",
          socket: "/tmp/tmux-1001/default",
        }),
      }),
      machineSession(randomUUID(), "Release notes", {
        dir: "/workspaces/docs",
        host: "laptop-7",
        lastSeen: now - 20 * 60_000,
      }),
    ]);
    return [
      { name: "list", path: "/machines", ready: listReady },
      {
        name: "peek",
        path: `/machines?item=${DRAW_HOST}`,
        ready: async (page) => {
          await listReady(page);
          await expect(page.getByTestId("machine-peek")).toBeVisible();
        },
      },
      {
        name: "machine",
        path: `/machines/${DRAW_HOST}`,
        ready: async (page) => {
          await expect(page.getByRole("heading", { level: 1, name: DRAW_HOST })).toBeVisible();
          await expect(page.getByTestId("window-drawing").first()).toBeVisible();
        },
      },
    ];
  },
};
