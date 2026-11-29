import { headingVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";

const BOX = "flex h-control-sm shrink-0 items-center px-2";

/** The app's name in its type: the one label the header, the stand-in and the account menu draw. */
export function AppNameLabel({ className }: { className?: string }) {
  return (
    <span className={cn(headingVariants({ size: "group" }), "truncate", className)}>Dispatch</span>
  );
}

/** The app's name in the narrow header: a link home. */
export function AppName({ className }: { className?: string }) {
  return (
    <PageLink
      className={cn(
        BOX,
        "min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        className
      )}
      page={routes.inbox.home}
    >
      <AppNameLabel />
    </PageLink>
  );
}

/** The app's name as text: where a link would read before sign-in is known, and in the account
 *  menu's place while its code loads. */
export function AppNameText() {
  return <AppNameLabel className={BOX} />;
}
