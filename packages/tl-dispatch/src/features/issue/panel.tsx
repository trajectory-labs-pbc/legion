import { headerBarClass } from "@legion/ui/lib/header-styles";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { Tabs, TabsList, TabsTrigger } from "@legion/ui/ui/tabs";
import { type ReactNode, useEffect } from "react";

import type { IssueDetails } from "@/data/issue/issue";
import type { IssueWrites } from "@/data/issue/writes";
import type { IssuePlace } from "@/navigation/issue-address";
import {
  type MarginDrawerPage,
  type MarginFill,
  useFillMarginSlot,
  useMarginDrawer,
  useMediaQuery,
} from "@/upstream/shell";
import { IssueStatusNotes } from "@/upstream/widgets/issue-fields";
import { MarginColumn } from "@/upstream/widgets/margin-column";
import { IssueDetailsMore } from "./details-more";
import { IssueProperties } from "./properties";
import type { FieldEditing } from "./use-issue-commands";

/** The panel is a column from here; below it the comments open over the page. */
const PANEL_COLUMN_QUERY = "(min-width: 64rem)";

/** The whole of upstream's margin, as it is. */
const WHOLE_MARGIN: MarginFill = (content) => content;

/** The head upstream draws over the comments where they cover the page: their name and Close. */
const OVERLAY_HEAD: MarginDrawerPage = {
  chrome: {},
  leaveFocusOnNextOpen: () => {},
  routeItem: () => undefined,
  takesLeaveFocus: () => false,
  words: { close: "Close", details: "Comments" },
};

/**
 * The panel beside the page: the issue's properties, or the comments on its documents. The comments
 * are upstream's margin in its drawer form, which opens itself when the reader presses a
 * highlighted passage or starts a comment: here the drawer open is the Comments tab chosen. The
 * margin stays mounted under Properties, so it hears those presses and keeps a draft.
 */
export function IssuePanel({
  arrival,
  editing,
  issue,
  place,
  writes,
}: {
  arrival: string;
  editing: FieldEditing;
  issue: IssueDetails;
  place: IssuePlace;
  writes: IssueWrites;
}): ReactNode {
  const drawer = useMarginDrawer();
  const column = useMediaQuery(PANEL_COLUMN_QUERY);
  useFillMarginSlot(WHOLE_MARGIN);
  const setPage = drawer?.setPage;
  useEffect(() => {
    setPage?.(column ? undefined : OVERLAY_HEAD);
    return () => setPage?.(undefined);
  }, [column, setPage]);
  const comments = drawer?.open === true;
  return (
    <div className="flex flex-col lg:h-full">
      <Tabs
        className={cn(headerBarClass, "data-[orientation=horizontal]:flex-row max-lg:hidden")}
        onValueChange={(value) => drawer?.setOpen(value === "comments")}
        value={comments ? "comments" : "properties"}
      >
        <TabsList
          className="self-stretch group-data-[orientation=horizontal]/tabs:h-auto"
          variant="line"
        >
          <TabsTrigger value="properties">Properties</TabsTrigger>
          <TabsTrigger value="comments">Comments</TabsTrigger>
        </TabsList>
      </Tabs>
      {/* Outside the tabs, since a key or the page's Reopen moves the status whichever one shows. */}
      <IssueStatusNotes
        issueKey={issue.key}
        noteClassName={cn(textVariants(), "px-6 py-2 text-danger lg:px-3")}
        statusMove={writes.statusMove}
      />
      <div className={cn("min-h-0 lg:overflow-y-auto", comments && "lg:hidden")}>
        <IssueProperties editing={editing} issue={issue} writes={writes} />
        <IssueDetailsMore
          arrival={arrival}
          asksPeople={place.section === "people"}
          issue={issue}
          writes={writes}
        />
      </div>
      {/* In the column the drawer, which upstream fixes to the window's edge, fills this box:
          `contain-layout` makes the box what it is fixed to. */}
      <div
        className={
          comments
            ? "lg:relative lg:min-h-0 lg:flex-1 lg:overflow-hidden lg:contain-layout lg:[&_hr]:hidden"
            : "contents"
        }
      >
        <MarginColumn />
      </div>
    </div>
  );
}
