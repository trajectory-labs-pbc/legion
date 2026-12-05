import { ViewHeader as HeaderRow } from "@legion/ui/blocks/view-header";
import { NavRow } from "@legion/ui/components/nav";
import type { ReactElement, ReactNode } from "react";

export interface ViewTab {
  label: string;
  link: ReactElement;
  current: boolean;
}

export function ViewTabLink({ tab }: { tab: ViewTab }): ReactNode {
  return (
    <NavRow aria-current={tab.current ? "page" : undefined} render={tab.link}>
      {tab.label}
    </NavRow>
  );
}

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
  endWraps?: boolean;
}): ReactNode {
  return (
    <HeaderRow
      count={count}
      end={end}
      endWraps={endWraps}
      controls={controls}
      tabs={
        tabs.length === 0 ? undefined : (
          <nav aria-label={`${title} views`} className="flex items-center gap-1">
            {tabs.map((tab) => (
              <ViewTabLink key={tab.label} tab={tab} />
            ))}
          </nav>
        )
      }
      title={title}
      // When the first tab repeats the title, the tab shows it; the h1 keeps it for readers.
      titleHidden={tabs[0]?.label === title}
    />
  );
}
