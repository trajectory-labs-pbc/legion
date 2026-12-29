import { Children, createContext, type ReactNode, useContext } from "react";
import { TruncatedText } from "#registry/legion/components/truncated-text";
import { headingVariants, textVariants } from "#registry/legion/lib/typography";
import { cn } from "#registry/legion/lib/utils";

const StackedContext = createContext(false);

/** The value's text when every part of it is a string or a number (`{5} of {8}`), else null. */
function textOf(children: ReactNode): string | null {
  const parts = Children.toArray(children);
  const isText = parts.every((part) => typeof part === "string" || typeof part === "number");
  return parts.length > 0 && isText ? parts.join("") : null;
}

function PropertiesPanel({
  stacked = false,
  children,
}: {
  stacked?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-label="Properties"
      className={stacked ? "border-b border-border py-2" : "py-2 max-lg:px-6"}
      data-slot="properties-panel"
    >
      <dl className={stacked ? undefined : "max-lg:flex max-lg:flex-wrap max-lg:gap-2"}>
        <StackedContext.Provider value={stacked}>{children}</StackedContext.Provider>
      </dl>
    </section>
  );
}

function Property({ label, children }: { label: string; children: ReactNode }) {
  const stacked = useContext(StackedContext);
  const text = textOf(children);
  return (
    <div
      className={cn(
        "flex h-row min-w-0 items-center gap-2 px-3",
        !stacked &&
          "max-lg:h-control-sm max-lg:gap-1.5 max-lg:rounded-badge max-lg:border max-lg:border-border max-lg:px-2"
      )}
      data-slot="property"
    >
      <dt
        className={cn(
          headingVariants({ size: "label", tone: "muted" }),
          "w-28 shrink-0 truncate",
          !stacked && "max-lg:w-auto"
        )}
      >
        {label}
      </dt>
      <dd
        className={cn(textVariants(), "flex min-w-0 flex-1 items-center gap-1.5 whitespace-nowrap")}
      >
        {text === null ? children : <TruncatedText text={text} />}
      </dd>
    </div>
  );
}

export { PropertiesPanel, Property };
