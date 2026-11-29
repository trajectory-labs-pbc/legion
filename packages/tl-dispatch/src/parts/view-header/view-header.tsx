import { ViewHeader as HeaderRow, HeaderTab } from "@legion/ui/blocks/view-header";
import type { ReactElement, ReactNode } from "react";

/** One of a page's views, as a tab of its header: a link to the view. */
export interface ViewTab {
  label: string;
  /** The link the tab draws as, such as a `PageLink`. */
  link: ReactElement;
  /** The view that shows; its tab is the current page. */
  current: boolean;
}

/** A view's header row, with the page's views as tabs that link to each (FR3). The title names
 *  the set of views and shows on each; a tab never repeats it. Below 1280 px a tab keeps its
 *  28 px pill, and the finger's 44 px is a box drawn around it (`data-hit-area`). */
export function ViewHeader({
  title,
  count,
  tabs = [],
  end,
}: {
  title: string;
  count?: number;
  tabs?: readonly ViewTab[];
  end?: ReactNode;
}): ReactNode {
  return (
    <HeaderRow
      count={count}
      end={end}
      tabs={
        tabs.length === 0 ? undefined : (
          <nav aria-label={`${title} views`} className="flex items-center gap-1">
            {tabs.map((tab) => (
              <HeaderTab
                aria-current={tab.current ? "page" : undefined}
                data-hit-area
                key={tab.label}
                render={tab.link}
              >
                {tab.label}
              </HeaderTab>
            ))}
          </nav>
        )
      }
      title={title}
    />
  );
}
