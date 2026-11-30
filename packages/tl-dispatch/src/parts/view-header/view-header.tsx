import { ViewHeader as HeaderRow, HeaderTab } from "@legion/ui/blocks/view-header";
import type { ReactElement, ReactNode } from "react";

/** One of a page's views, as a tab of its header: a link to the view. */
export interface ViewTab {
  label: string;
  /** The link the tab draws as, such as a `PageLink`. */
  link: ReactElement;
  /** The view that shows; its tab is the current page. */
  current: boolean;
  /** How many records the view holds, after its label, zero included. */
  count?: number;
}

/** The tabs as links in one `nav`, named after the set of views. */
function Tabs({ title, tabs }: { title: string; tabs: readonly ViewTab[] }): ReactNode {
  return (
    <nav aria-label={`${title} views`} className="flex items-center gap-1">
      {tabs.map((tab) => (
        <HeaderTab
          aria-current={tab.current ? "page" : undefined}
          data-hit-area
          key={tab.label}
          render={tab.link}
        >
          {tab.label}
          {tab.count === undefined ? null : (
            <span className="ml-1.5 tabular-nums" data-slot="tab-count">
              {tab.count}
            </span>
          )}
        </HeaderTab>
      ))}
    </nav>
  );
}

/** A view's header row, with the page's views as tabs that link to each (FR3). The title names
 *  the set of views and shows on each; a tab never repeats it. Below 1280 px a tab keeps its
 *  28 px pill, and the finger's 44 px is a box drawn around it (`data-hit-area`). With `tabsBelow`,
 *  where the tabs' words would cut the title, as on a phone, they stand in a strip of their own
 *  under the header, their first label on the gutter, and scroll sideways there. */
export function ViewHeader({
  title,
  count,
  tabs = [],
  tabsBelow = false,
  end,
}: {
  title: string;
  count?: number;
  tabs?: readonly ViewTab[];
  tabsBelow?: boolean;
  end?: ReactNode;
}): ReactNode {
  const drawn = tabs.length === 0 ? undefined : <Tabs tabs={tabs} title={title} />;
  return (
    <>
      <HeaderRow count={count} end={end} tabs={tabsBelow ? undefined : drawn} title={title} />
      {tabsBelow && drawn !== undefined ? (
        <div
          className="scrollbar-none flex h-11 shrink-0 items-center overflow-x-auto border-b border-border px-gutter *:-ml-2"
          data-slot="view-tabs"
        >
          {drawn}
        </div>
      ) : null}
    </>
  );
}
