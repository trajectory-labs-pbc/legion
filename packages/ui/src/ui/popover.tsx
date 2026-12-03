import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import type { ComponentProps } from "react";
import { useIsInsideModalSurface } from "#registry/legion/lib/modal-surface-context";
import { popupMotion } from "#registry/legion/lib/overlay-styles";
import { headingVariants } from "#registry/legion/lib/typography";
import { cn } from "#registry/legion/lib/utils";
import { OverlayOutline, SurfaceTitleElement } from "#registry/legion/ui/heading";

function Popover<Payload = unknown>({ modal, ...props }: PopoverPrimitive.Root.Props<Payload>) {
  const insideModalSurface = useIsInsideModalSurface();
  return <PopoverPrimitive.Root<Payload> modal={modal ?? insideModalSurface} {...props} />;
}

function PopoverTrigger<Payload = unknown>(props: PopoverPrimitive.Trigger.Props<Payload>) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />;
}

function PopoverContent({
  className,
  side = "bottom",
  align = "center",
  sideOffset = 4,
  alignOffset = 0,
  anchor,
  children,
  ...props
}: PopoverPrimitive.Popup.Props &
  Pick<
    PopoverPrimitive.Positioner.Props,
    "side" | "align" | "sideOffset" | "alignOffset" | "anchor"
  >) {
  // z-overlay on the portal puts Base UI's modal backdrop over a sheet's scrim below.
  return (
    <PopoverPrimitive.Portal className="relative z-overlay">
      <PopoverPrimitive.Positioner
        className="isolate z-overlay"
        side={side}
        align={align}
        sideOffset={sideOffset}
        alignOffset={alignOffset}
        {...(anchor === undefined ? {} : { anchor })}
      >
        <PopoverPrimitive.Popup
          data-slot="popover-content"
          className={cn(
            "z-overlay w-72 rounded-md border bg-popover p-4 shadow-popover text-popover-foreground outline-hidden",
            popupMotion,
            className
          )}
          {...props}
        >
          <OverlayOutline>{children}</OverlayOutline>
        </PopoverPrimitive.Popup>
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  );
}

function PopoverHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="popover-header"
      className={cn("flex flex-col gap-1 text-sm", className)}
      {...props}
    />
  );
}

function PopoverTitle({ className, ...props }: PopoverPrimitive.Title.Props) {
  return (
    <PopoverPrimitive.Title
      render={<SurfaceTitleElement />}
      data-slot="popover-title"
      className={cn(headingVariants({ size: "group" }), className)}
      {...props}
    />
  );
}

function PopoverDescription({ className, ...props }: PopoverPrimitive.Description.Props) {
  return (
    <PopoverPrimitive.Description
      data-slot="popover-description"
      className={cn("text-muted-foreground", className)}
      {...props}
    />
  );
}

export { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger };
