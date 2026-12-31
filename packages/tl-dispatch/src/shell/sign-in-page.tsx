import { MessagePage } from "@legion/ui/blocks/message-page";
import { textVariants } from "@legion/ui/lib/typography";
import { Button } from "@legion/ui/ui/button";
import type { ReactNode } from "react";
import { useLeaveToSignIn } from "@/data/sign-ins";
import { useSignInHref } from "@/navigation/hooks";
import { ForkView } from "@/upstream/mark";
import { KeptWrites } from "@/upstream/widgets/kept-writes";

/** The sign-in page, which leads back to the page it stands in for. A lapsed session shows the writes
 *  it keeps, and the link is described by those that leaving drops. */
export function SignInPage(): ReactNode {
  const leaveToSignIn = useLeaveToSignIn();
  const href = useSignInHref();
  return (
    <MessagePage eyebrow="Dispatch" title="Make the next decision clear.">
      <p className={textVariants({ className: "mt-3", tone: "muted" })}>
        Sign in to review your team&apos;s open decisions.
      </p>
      <KeptWrites>
        {(describedBy) => (
          <ForkView>
            <Button
              className="mt-8"
              render={
                <a
                  aria-describedby={describedBy}
                  href={href}
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                    leaveToSignIn();
                  }}
                />
              }
              size="lg"
            >
              Sign in with Google
            </Button>
          </ForkView>
        )}
      </KeptWrites>
    </MessagePage>
  );
}
