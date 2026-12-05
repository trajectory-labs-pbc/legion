import type { ReactNode, Ref } from "react";
import { Text } from "#registry/legion/components/text";
import { cn, isDrawn } from "#registry/legion/lib/utils";
import { Heading, HeadingSection } from "#registry/legion/ui/heading";
import { Label } from "#registry/legion/ui/label";

function SettingsSection({
  id,
  title,
  description,
  end,
  children,
  ref,
}: {
  id: string;
  title: ReactNode;
  description?: ReactNode;
  end?: ReactNode;
  children: ReactNode;
  ref?: Ref<HTMLElement>;
}) {
  const headingId = `${id}-heading`;
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-4 [[data-slot=settings-section]+&]:mt-4 [[data-slot=settings-section]+&]:border-t [[data-slot=settings-section]+&]:pt-4"
      data-slot="settings-section"
      id={id}
      ref={ref}
    >
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Heading id={headingId} size="section">
            {title}
          </Heading>
          {isDrawn(description) ? (
            <Text render={<div />} tone="muted">
              {description}
            </Text>
          ) : null}
        </div>
        {isDrawn(end) ? <div className="flex shrink-0 items-center gap-1">{end}</div> : null}
      </div>
      <HeadingSection>{children}</HeadingSection>
    </section>
  );
}

function SettingsFoot({ note, children }: { note?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3" data-slot="settings-foot">
      {children}
      {isDrawn(note) ? (
        <Text size="caption" tone="muted">
          {note}
        </Text>
      ) : null}
    </div>
  );
}

interface SettingsControlProps {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}

/** The error's region is always drawn, so a reader hears an error once when it appears or
 *  changes. */
function SettingsRow({
  id,
  label,
  description,
  error,
  control = "field",
  children,
}: {
  id: string;
  control?: "field" | "compact";
  label: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  children: (control: SettingsControlProps) => ReactNode;
}) {
  const descriptionId = isDrawn(description) ? `${id}-description` : undefined;
  const errorId = isDrawn(error) ? `${id}-error` : undefined;
  const describedBy = [descriptionId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div
      className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4"
      data-slot="settings-row"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Label htmlFor={id}>{label}</Label>
        {descriptionId === undefined ? null : (
          <Text id={descriptionId} render={<p />} size="caption" tone="muted">
            {description}
          </Text>
        )}
      </div>
      <div
        className={cn("flex min-w-0 flex-col", control === "field" ? "sm:w-1/2" : "sm:shrink-0")}
      >
        <div className="flex sm:justify-end">
          {children({
            id,
            "aria-describedby": describedBy,
            "aria-invalid": errorId === undefined ? undefined : true,
          })}
        </div>
        <div role="alert">
          {errorId === undefined ? null : (
            <Text className="mt-1 text-danger" id={errorId} render={<p />} size="caption">
              {error}
            </Text>
          )}
        </div>
      </div>
    </div>
  );
}

export { type SettingsControlProps, SettingsFoot, SettingsRow, SettingsSection };
