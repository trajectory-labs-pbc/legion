import { cn } from "cn";
import type { FormEvent, ReactNode } from "react";

import { Label } from "#registry/legion/ui/label";

/** Labelled fields on one line that wraps, aligned on their controls' bottom edge, with the
 *  submit button last. A form when it has `onSubmit`, else a group inside the caller's form. */
function FieldRow({
  children,
  onSubmit,
}: {
  children: ReactNode;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const className = "flex flex-wrap items-end gap-3";
  return onSubmit === undefined ? (
    <div className={className} data-slot="field-row">
      {children}
    </div>
  ) : (
    <form className={className} data-slot="field-row" onSubmit={onSubmit}>
      {children}
    </form>
  );
}

/** One field of a `FieldRow`: its label above its control. `grow` shares the row's free width
 *  from 160 px; `className` sets another width. */
function Field({
  label,
  htmlFor,
  grow = false,
  className,
  children,
}: {
  label: ReactNode;
  htmlFor: string;
  grow?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn("flex flex-col gap-1", grow && "min-w-40 flex-1", className)}
      data-slot="field"
    >
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

export { Field, FieldRow };
