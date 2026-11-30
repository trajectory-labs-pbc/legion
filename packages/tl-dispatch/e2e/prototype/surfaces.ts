// The surfaces the prototype's tour photographs, in the order the pull request shows them.
import { expect } from "../test";
import { tour as broadcasts } from "./broadcasts.tour";
import { tour as conversation } from "./conversation.tour";
import { tour as document } from "./document.tour";
import { tour as inbox } from "./inbox.tour";
import { tour as machines } from "./machines.tour";
import { tour as projects } from "./projects.tour";
import { tour as search } from "./search.tour";
import { tour as settings } from "./settings.tour";
import type { TourSurface } from "./tour-stop";

/** The frame around an empty Inbox: what a person sees before any record exists. */
const frame: TourSurface = {
  name: "frame",
  seed: async () => [
    {
      name: "empty-inbox",
      path: "/",
      ready: async (page) => {
        await expect(page.getByRole("heading", { level: 1, name: "Inbox" })).toBeVisible();
      },
    },
  ],
};

export const SURFACES: readonly TourSurface[] = [
  frame,
  inbox,
  projects,
  conversation,
  document,
  broadcasts,
  machines,
  search,
  settings,
];
