import { headerBarClass } from "@legion/ui/lib/header-styles";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { Tabs, TabsList, TabsTrigger } from "@legion/ui/ui/tabs";
import { type ReactNode, useEffect } from "react";

import type { IssueDetails } from "@/data/issue/issue";
import type { IssueWrites } from "@/data/issue/writes/use-issue-writes";
import { type IssuePlace, itemBesideDocument } from "@/navigation/issue-address";
import {
  type MarginDrawerPage,
  type MarginFill,
  useFillMarginSlot,
  useMarginDrawer,
} from "@/upstream/shell";
import { IssueStatusNotes } from "@/upstream/widgets/issue-fields";
import { MarginColumn } from "@/upstream/widgets/margin-column";
import { IssueDetailsMore } from "./details-more";
import { IssueProperties } from "./properties/issue-properties";
import type { FieldEditing } from "./use-issue-commands";

/** The whole of upstream's margin, as it is. */
const WHOLE_MARGIN: MarginFill = (content) => content;

/** What upstream's drawer asks of the page: the comment an address lands on, and the words of the
 *  head it draws over the comments. Upstream gives that head no name of its own, so `chrome`, which
 *  it puts on the head's words, marks it for the column to hide. */
const COMMENTS_DRAWER: MarginDrawerPage = {
  chrome: { "data-comments-head": "" },
  leaveFocusOnNextOpen: () => {},
  routeItem: ({ search }) => itemBesideDocument(search),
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
  useFillMarginSlot(WHOLE_MARGIN);
  const setPage = drawer?.setPage;
  useEffect(() => {
    setPage?.(COMMENTS_DRAWER);
    return () => setPage?.(undefined);
  }, [setPage]);
  const comments = drawer?.open === true;
  return (
    <div className="flex flex-col lg:h-full">
      <Tabs
        className={cn(headerBarClass, "data-[orientation=horizontal]:flex-row max-lg:hidden")}
        onValueChange={(value) => drawer?.setOpen(value === "comments", "reader")}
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
        statusMove={writes.status.question}
      />
      <div className={cn("min-h-0 lg:overflow-y-auto", comments && "lg:hidden")}>
        <IssueProperties editing={editing} issue={issue} writes={writes} />
        <IssueDetailsMore
          arrival={arrival}
          asksPeople={place.section === "people"}
          issue={issue}
          relations={writes.relations}
        />
      </div>
      {/* In the column the drawer, which upstream fixes to the window's edge, fills this box:
          `contain-layout` makes the box what it is fixed to. The tabs name the comments there and
          the page sets the width, so the drawer's own head and resize handle go. */}
      <div
        className={
          comments
            ? "lg:relative lg:min-h-0 lg:flex-1 lg:overflow-hidden lg:contain-layout lg:[&_[aria-label='Resize_margin']]:hidden lg:[&_:has(>[data-comments-head])]:hidden"
            : "contents"
        }
      >
        <MarginColumn />
      </div>
    </div>
  );
}
