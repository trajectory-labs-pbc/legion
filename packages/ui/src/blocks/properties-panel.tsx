import { cn } from "cn";
import { Children, createContext, isValidElement, type ReactNode, useContext } from "react";

import { headingVariants, textVariants } from "#registry/legion/lib/typography";
import { isDrawn } from "#registry/legion/lib/utils";
import { TruncatedText } from "#registry/legion/ui/truncated-text";

const StackedContext = createContext(false);

/** The value's text when every part of it is a string or a number (`{5} of {8}`), else null. */
function textOf(children: ReactNode): string | null {
  const parts = Children.toArray(children);
  const isText = parts.every((part) => typeof part === "string" || typeof part === "number");
  return parts.length > 0 && isText ? parts.join("") : null;
}

/** Whether a child draws nothing: a `Property` with no value that a person cannot set (IV6). */
function drawsNothing(child: ReactNode): boolean {
  if (!isValidElement<{ editable?: boolean; children?: ReactNode }>(child)) return !isDrawn(child);
  return child.type === Property && child.props.editable !== true && !isDrawn(child.props.children);
}

/** A record's properties, a description list (IV1, IV6): rows from 1024 px, and below 1024 px a
 *  row of chips, the text box's second block. `RecordView` places it. With `stacked`, as in a
 *  peek, it is rows at every width. With no property to draw it draws nothing, not an empty
 *  block. A page that hides the panel does not draw it. */
function PropertiesPanel({
  stacked = false,
  children,
}: {
  stacked?: boolean;
  children: ReactNode;
}) {
  if (Children.toArray(children).every(drawsNothing)) return null;
  return (
    <section
      aria-label="Properties"
      className={stacked ? "border-b border-border py-2" : "lg:py-2"}
      data-slot="properties-panel"
    >
      <dl className={stacked ? undefined : "max-lg:flex max-lg:flex-wrap max-lg:gap-2"}>
        <StackedContext.Provider value={stacked}>{children}</StackedContext.Provider>
      </dl>
    </section>
  );
}

/** One property: a 32 px row placed as a list row (GP2), with its label at the left and its value
 *  at the right, or a chip of the two below 1024 px, as wide as its text up to the line's width. A value of strings and numbers is one line of
 *  text, cut with its full text in a tooltip (LR1); a value that is a part of its own, such as a
 *  link or a picker, keeps to one line itself. A chip that starts the value is pulled left by
 *  its own padding, so its face sits where text would (GP2). A property a person can set
 *  (`editable`) reads "Add <property>" when empty, muted, and opens its picker; a fact with no value
 *  is not drawn (IV6). */
function Property({
  label,
  editable = false,
  children,
}: {
  label: string;
  /** A person can set it here, so an empty value offers to add one. */
  editable?: boolean;
  children?: ReactNode;
}) {
  const stacked = useContext(StackedContext);
  const empty = !isDrawn(children);
  if (empty && !editable) return null;
  const text = empty ? null : textOf(children);
  return (
    <div
      className={cn(
        "mx-inset flex h-row min-w-0 items-center gap-2 px-row-pad",
        !stacked &&
          "max-lg:mx-0 max-lg:h-control-sm max-lg:max-w-full max-lg:gap-1.5 max-lg:rounded-badge max-lg:border max-lg:border-border max-lg:px-2"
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
        className={cn(
          textVariants(),
          "flex min-w-0 flex-1 items-center gap-1.5 whitespace-nowrap",
          // A chip's value takes its text's width, not a share of a width it has none of. Its first
          // part keeps its own left margin: a ref chip's pull to the text's edge would take that
          // much from the value's width, and cut a short name.
          !stacked && "max-lg:flex-initial max-lg:*:first:ml-0"
        )}
      >
        {empty ? (
          <span className="min-w-0 truncate text-muted-foreground">Add {label.toLowerCase()}</span>
        ) : text === null ? (
          children
        ) : (
          <TruncatedText text={text} />
        )}
      </dd>
    </div>
  );
}

export { PropertiesPanel, Property };
