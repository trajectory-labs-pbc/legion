import { CopyIcon } from "lucide-react";
import type { ComponentProps, MouseEvent } from "react";

import { Button } from "#registry/legion/ui/button";

/** A ghost icon button that puts `text` on the clipboard. `label` names it for a screen reader;
 *  `onCopied` hears whether the copy took, so the app can say so (a toast). An `onClick` a
 *  wrapper gives it, such as a tooltip's trigger, runs too. */
function CopyButton({
  text,
  label = "Copy",
  onCopied,
  onClick,
  size = "icon-xs",
  ...props
}: Omit<ComponentProps<typeof Button>, "children"> & {
  text: string;
  label?: string;
  onCopied?: (copied: boolean) => void;
}) {
  const copy = (event: MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    navigator.clipboard.writeText(text).then(
      () => onCopied?.(true),
      () => onCopied?.(false)
    );
  };
  return (
    <Button
      aria-label={label}
      data-slot="copy-button"
      size={size}
      variant="ghost"
      {...props}
      onClick={copy}
    >
      <CopyIcon aria-hidden />
    </Button>
  );
}

export { CopyButton };
