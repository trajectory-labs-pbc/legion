import { Button } from "@legion/ui/ui/button";
import type { ReactNode } from "react";

import { nextPageSize } from "./bands";

/** A group's Show more, which draws the next page of the `held` rows; `groupName` names the group
 *  in its text, when it has a name. */
export function ShowMore({
  held,
  groupName,
  onShowMore,
}: {
  held: number;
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
      Show {nextPageSize(held)} more
      {groupName === undefined ? "" : ` in ${groupName}`}
    </Button>
  );
}
