import { Children, createContext, type ReactNode, useContext } from "react";
import { TruncatedText } from "#registry/legion/components/truncated-text";
import { headingVariants, textVariants } from "#registry/legion/lib/typography";
import { cn } from "#registry/legion/lib/utils";

const StackedContext = createContext(false);

/** The chips of a list of properties below 1024 px; rows at every width when `stacked`. */
const listClass = (stacked: boolean) =>
  stacked ? undefined : "max-lg:flex max-lg:flex-wrap max-lg:gap-2";

/** The value's text when every part of it is a string or a number (`{5} of {8}`), else null. */
function textOf(children: ReactNode): string | null {
  const parts = Children.toArray(children);
  const isText = parts.every((part) => typeof part === "string" || typeof part === "number");
  return parts.length > 0 && isText ? parts.join("") : null;
}

/** A record's properties, a description list (IV1, IV6): rows from 1024 px, and a row of chips
 *  below 1024 px. `RecordView` places it. With `stacked`, as in a peek, it is rows at every
 *  width. A page that hides the panel does not draw it. */
function PropertiesPanel({
  label = "Properties",
  stacked = false,
  groups,
  children,
}: {
  /** The region's name, where a page draws more than one. */
  label?: string;
  stacked?: boolean;
  /** `PropertyGroup`s, under the properties: each is a list of its own. */
  groups?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className={stacked ? "border-b border-border py-2" : "py-2 max-lg:px-6"}
      data-slot="properties-panel"
    >
      <StackedContext.Provider value={stacked}>
        <dl className={listClass(stacked)}>{children}</dl>
        {groups}
      </StackedContext.Provider>
    </section>
  );
}

/** Properties of one kind under a name, 16 px below the group before it. Below 1024 px, where the
 *  properties are chips, the group draws no name. */
function PropertyGroup({ title, children }: { title: string; children: ReactNode }) {
  const stacked = useContext(StackedContext);
  return (
    <div className={cn("mt-4", !stacked && "max-lg:mt-2")} data-slot="property-group">
      <div
        className={cn(
          headingVariants({ size: "label" }),
          "flex h-row items-center px-3",
          !stacked && "max-lg:hidden"
        )}
      >
        {title}
      </div>
      <dl aria-label={title} className={listClass(stacked)}>
        {children}
      </dl>
    </div>
  );
}

/** One property: a 32 px row with its label at the left and its value at the right, or a chip of
 *  the two below 1024 px. A value of strings and numbers is one line of text, cut with its full
 *  text in a tooltip (LR1); a value that is a part of its own, such as a link or a picker, keeps to
 *  one line itself. */
function Property({
  label,
  wraps = false,
  children,
}: {
  label: string;
  /** The row grows with a value that takes more than a line, such as labels. */
  wraps?: boolean;
  children: ReactNode;
}) {
  const stacked = useContext(StackedContext);
  const text = textOf(children);
  return (
    <div
      className={cn(
        "flex h-row min-w-0 items-center gap-2 px-3",
        !stacked &&
          "max-lg:h-control-sm max-lg:gap-1.5 max-lg:rounded-badge max-lg:border max-lg:border-border max-lg:px-2",
        wraps && "h-auto min-h-row max-lg:h-auto max-lg:min-h-control-sm"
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

/** A property whose value needs more than a row, such as a small form: its name, then the value
 *  under it at the panel's full width. */
function PropertyBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 px-3 py-1.5" data-slot="property-block">
      <dt className={headingVariants({ size: "label", tone: "muted" })}>{label}</dt>
      <dd className={cn(textVariants(), "min-w-0")}>{children}</dd>
    </div>
  );
}

export { PropertiesPanel, Property, PropertyBlock, PropertyGroup };
