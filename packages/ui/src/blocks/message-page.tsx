import type { ReactNode } from "react";
import { textVariants } from "#registry/legion/lib/typography";
import { isDrawn } from "#registry/legion/lib/utils";
import { SurfaceTitle } from "#registry/legion/ui/heading";

/** A page that stands in for the app: who it is from, a title, and what to do next. It is a card
 *  (SU3) on GP4's rhythm: the name and the title 8 px apart, 12 px from them to the body, and the
 *  body's parts 8 px apart, each at its own width. */
function MessagePage({
  eyebrow,
  title,
  children,
}: {
  /** The app's name, above the title. */
  eyebrow: ReactNode;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <main
      data-slot="message-page"
      className="grid min-h-dvh place-items-center bg-background px-6 text-foreground"
    >
      <section className="flex w-full max-w-md flex-col gap-3 rounded-lg border bg-card p-4 text-card-foreground">
        <div className="flex flex-col gap-2">
          <p className={textVariants({ tone: "muted", weight: "medium" })}>{eyebrow}</p>
          <SurfaceTitle size="page">{title}</SurfaceTitle>
        </div>
        {isDrawn(children) ? (
          <div className="flex flex-col items-start gap-2">{children}</div>
        ) : null}
      </section>
    </main>
  );
}

export { MessagePage };
