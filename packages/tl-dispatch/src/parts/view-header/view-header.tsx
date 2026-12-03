import { ViewHeader as HeaderRow } from "@legion/ui/blocks/view-header";
import { NavRow } from "@legion/ui/components/nav";
import type { ReactElement, ReactNode } from "react";

/** One of a page's views, as a tab of its header: a link to the view. */
export interface ViewTab {
  label: string;
  /** The link the tab draws as, such as a `PageLink`. */
  link: ReactElement;
  /** The view that shows; its tab is the current page. */
  current: boolean;
}

/** One tab: a link to its view, current while the view shows. A page may draw one outside the
 *  header, as the Machines window strip does. */
export function ViewTabLink({ tab }: { tab: ViewTab }): ReactNode {
  return (
    <NavRow aria-current={tab.current ? "page" : undefined} render={tab.link}>
      {tab.label}
    </NavRow>
  );
}

/** A view's header row, with the page's views as tabs that link to each (FR3), then the view's
 *  `controls`, such as its Filter and Display buttons. */
export function ViewHeader({
  title,
  count,
  tabs = [],
  controls,
  end,
  endWraps,
}: {
  title: string;
  count?: number;
  tabs?: readonly ViewTab[];
  controls?: ReactNode;
  end?: ReactNode;
  /** Below 768 px, `end` takes a full-width line of its own under the row. */
  endWraps?: boolean;
}): ReactNode {
  return (
    <HeaderRow
      count={count}
      end={end}
      endWraps={endWraps}
      tabs={
        tabs.length === 0 && controls === undefined ? undefined : (
          <>
            {tabs.length === 0 ? null : (
              <nav aria-label={`${title} views`} className="flex items-center gap-1">
                {tabs.map((tab) => (
                  <ViewTabLink key={tab.label} tab={tab} />
                ))}
              </nav>
            )}
            {controls}
          </>
        )
      }
      // When the first tab repeats the title, the tab shows it; the h1 keeps it for readers.
      title={tabs[0]?.label === title ? <span className="sr-only">{title}</span> : title}
    />
  );
}
