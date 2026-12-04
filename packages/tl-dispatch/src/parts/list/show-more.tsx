import { Button } from "@legion/ui/ui/button";
import type { ReactNode } from "react";

/** A group's Show more, which draws `more` rows; `groupName` names the group in its text, when it
 *  has a name. */
export function ShowMore({
  more,
  groupName,
  onShowMore,
}: {
  more: number;
  groupName: string | undefined;
  onShowMore: () => void;
}): ReactNode {
  return (
    <Button
      className="w-full justify-start rounded-none px-3 text-muted-foreground"
      onClick={onShowMore}
      size="lg"
      variant="ghost"
    >
      Show {more} more
      {groupName === undefined ? "" : ` in ${groupName}`}
    </Button>
  );
}
