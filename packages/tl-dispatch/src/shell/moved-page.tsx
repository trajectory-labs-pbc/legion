import { MessagePage } from "@legion/ui/blocks/message-page";
import { textVariants } from "@legion/ui/lib/typography";
import { Button } from "@legion/ui/ui/button";
import type { ReactNode } from "react";
import { FormerPushUpkeep } from "./push-upkeep";

/** Shown at an address Dispatch left: the one place to go is its new address. */
export function MovedPage({ address }: { address: string }): ReactNode {
  return (
    <MessagePage eyebrow="Dispatch" title="Dispatch moved">
      <FormerPushUpkeep />
      <p className={textVariants({ className: "mt-3", tone: "muted" })}>
        Open Dispatch at its new address:
      </p>
      <Button className="max-w-full" render={<a href={address} />} variant="link">
        <span className="truncate">{address}</span>
      </Button>
    </MessagePage>
  );
}
