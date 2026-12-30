import type { Page } from "@/navigation/page";
import type { PageRoute, RoutePath } from "@/navigation/page-route";
import { useCurrentRoute as useRoute } from "@/navigation/route-tree";
import type { routes } from "@/navigation/routes";
import { useIssuePageChoice } from "@/upstream/shell";

/** How the shell frames a page. Every field is off when left out. */
export interface PageLayout {
  /**
   * The page owns its scroller and gets exactly the viewport; `"reading-pane"`: only while the
   * Inbox's reading pane can show beside the list, and also below that width while the reader has
   * a row open (`useInboxFillsWindow` for the new Inbox, `useInboxFillsViewport` for upstream's).
   * `"threads-tab"`: from 1024 px, where the issue's Threads tab shows a thread beside its list;
   * below that its list scrolls with the page, to the page's foot.
   */
  readonly fillsViewport?: boolean | "reading-pane" | "threads-tab";
  /** The page draws to the panel's edges: main has no padding, and the page pads itself. */
  readonly flush?: boolean;
  /** The page has the margin column. */
  readonly margin?: boolean;
  /**
   * The address can take the outline issue page's frame, where the page frames itself and the
   * navigation goes into a drawer. The shell applies it only when the reader chose the outline page.
   */
  readonly outlineFrame?: boolean;
  /** The issue the page shows, whose Details drawer it holds in its own frame. */
  readonly issue?: string;
  /** The project the page belongs to. */
  readonly project?: string;
  /**
   * Only the new issue page knows the address (its Threads view): where the reader draws today's
   * issue page, which draws its not-found page there, the shell names no issue and no project.
   */
  readonly newIssuePageOnly?: boolean;
  /** The page is the Inbox, so the inbox drawer has nothing to add. */
  readonly inbox?: boolean;
}

type Routes = typeof routes;

/** The id `routes` files the addresses `R` under. */
type IdOf<R> = {
  [Id in keyof Routes]: [Routes[Id]] extends [R] ? ([R] extends [Routes[Id]] ? Id : never) : never;
}[keyof Routes];

/**
 * A page of the app, typed from its addresses in `routes`: a route it misses, adds or puts on
 * another address fails tsc.
 */
export type AppPage<R extends Readonly<Record<string, RoutePath>>> = Omit<
  Page<PageLayout>,
  "id" | "routes"
> & {
  id: IdOf<R>;
  routes: {
    readonly [Name in keyof R]: R[Name] extends RoutePath<infer Path, infer Search>
      ? PageRoute<Path, Search, PageLayout>
      : never;
  };
};

/**
 * The page and route the address opens, with the shell's frame options for this reader, and
 * whether they draw the new issue page (`newIssuePage`), read once here for the caller: where
 * they draw today's, an address only the new page knows names no issue and no project.
 */
export function useCurrentRoute() {
  const current = useRoute<PageLayout>();
  const newIssuePage = useIssuePageChoice()[0] === "outline";
  const route =
    current?.layout?.newIssuePageOnly !== true || newIssuePage
      ? current
      : { ...current, layout: { ...current.layout, issue: undefined, project: undefined } };
  return { route, newIssuePage };
}
