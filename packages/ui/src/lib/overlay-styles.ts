export const popupMotion =
  "motion-safe:transition-opacity motion-safe:duration-popup data-ending-style:opacity-0 data-starting-style:opacity-0";

export const modalPopupMotion =
  "motion-safe:transition-opacity motion-safe:duration-modal data-ending-style:opacity-0 data-starting-style:opacity-0";

/** A nested modal renders no backdrop, so one scrim dims the page. */
export const scrimClass = `fixed inset-0 z-overlay bg-scrim/50 ${modalPopupMotion}`;

export const coveredClass =
  "after:pointer-events-none after:absolute after:inset-0 after:bg-scrim after:opacity-0 motion-safe:after:transition-opacity motion-safe:after:duration-modal data-nested-dialog-open:after:opacity-25 data-nested-drawer-open:after:opacity-25";

export const closeButtonClass =
  "absolute top-3 right-3 inline-flex size-6 items-center justify-center text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-disabled [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4";

export const modalViewportClass =
  "fixed inset-0 z-overlay flex overflow-y-auto overscroll-contain p-4";

export const dialogPopupClass = `relative m-auto grid w-full gap-4 rounded-xl border bg-popover p-6 text-popover-foreground shadow-dialog outline-hidden sm:max-w-lg ${modalPopupMotion} ${coveredClass}`;

export const highlightClass =
  "data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:inset-ring data-highlighted:inset-ring-muted-foreground";

export const listItemClass = `relative flex h-control-sm w-full cursor-default items-center gap-2 rounded-sm pr-8 pl-2 text-sm outline-hidden select-none ${highlightClass} data-disabled:pointer-events-none data-disabled:opacity-disabled [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4`;
