// What a surface gives the prototype's screenshot tour (tour.e2e.ts): its seed, and the stops to
// photograph once the seed has run.
import type { Page } from "@playwright/test";

export interface TourStop {
  /** The screenshot's file name: `<surface>-<name>-<width>-<scheme>.png`. */
  name: string;
  /** The path to open. */
  path: string;
  /** Resolves once the fork's view shows its seeded data, and fails if it never does. */
  ready: (page: Page) => Promise<void>;
  /** Optional: what to do after `ready` and before the screenshots, such as opening a peek. */
  open?: (page: Page) => Promise<void>;
  /** Optional: the widths to photograph it at, in place of the tour's wide and phone widths. */
  widths?: readonly number[];
}

export interface TourSurface {
  name: string;
  /** Seeds the records through the API and returns the stops that show them. */
  seed: () => Promise<TourStop[]>;
}
