import type { Page } from "@/navigation/page";
import type { PageRoute, RoutePath } from "@/navigation/page-route";
import { useCurrentRoute as useRoute } from "@/navigation/route-tree";
import type { routes } from "@/navigation/routes";
import { useIssuePageChoice } from "@/upstream/shell";

export interface PageLayout {
  /**
   * `"reading-pane"`: only while the Inbox's reading pane can show beside the list, and also below
   * that width while the reader has a row open (`useInboxFillsWindow` for the new Inbox,
   * `useInboxFillsViewport` for upstream's).
   */
  readonly fillsViewport?: boolean | "reading-pane";
  readonly flush?: boolean;
  readonly margin?: boolean;
  /** The shell applies it only when the reader chose the outline page. */
  readonly outlineFrame?: boolean;
  readonly issue?: string;
  readonly project?: string;
  /**
   * Only the new issue page knows the address (its Threads view): where the reader draws today's
   * issue page, which draws its not-found page there, the shell names no issue and no project.
   */
  readonly newIssuePageOnly?: boolean;
  readonly inbox?: boolean;
  readonly liveView?: string;
}

type Routes = typeof routes;

type IdOf<R> = {
  [Id in keyof Routes]: [Routes[Id]] extends [R] ? ([R] extends [Routes[Id]] ? Id : never) : never;
}[keyof Routes];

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

export function useCurrentRoute() {
  const current = useRoute<PageLayout>();
  const newIssuePage = useIssuePageChoice()[0] === "outline";
  const route =
    current?.layout?.newIssuePageOnly !== true || newIssuePage
      ? current
      : { ...current, layout: { ...current.layout, issue: undefined, project: undefined } };
  return { route, newIssuePage };
}
