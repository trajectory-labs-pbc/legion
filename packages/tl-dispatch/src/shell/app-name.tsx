import { headingVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";

const BOX = "flex h-control-sm shrink-0 items-center px-2";

export function AppNameLabel({ className }: { className?: string }) {
  return (
    <span className={cn(headingVariants({ size: "group" }), "truncate", className)}>Dispatch</span>
  );
}

export function AppName({ className }: { className?: string }) {
  return (
    <PageLink
      className={cn(
        BOX,
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        className
      )}
      page={routes.inbox.home}
    >
      <AppNameLabel />
    </PageLink>
  );
}

export function AppNameText() {
  return <AppNameLabel className={BOX} />;
}
