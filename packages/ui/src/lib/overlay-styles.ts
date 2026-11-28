// Class names the overlays share.

// Motion is one opacity fade, from these three constants alone (MO2).

/** The open and close fade of a floating popup: a popover, a menu, a select, a tooltip, a toast. */
export const popupMotion =
  "motion-safe:transition-opacity motion-safe:duration-(--duration-popup) data-ending-style:opacity-0 data-starting-style:opacity-0";

/** The open and close fade of a dialog, a sheet or a drawer, and of their scrim. */
export const modalPopupMotion =
  "motion-safe:transition-opacity motion-safe:duration-(--duration-modal) data-ending-style:opacity-0 data-starting-style:opacity-0";

/** The fade in of a part the page shows: a peek, a reading pane, a selection bar, an inline alert.
 *  It leaves at once. */
export const panelMotion =
  "motion-safe:transition-opacity motion-safe:duration-(--duration-modal) motion-safe:starting:opacity-0";

/** A toast's surface (SU5, TO1): one line on `bg-popover` with a 1 px edge, its action at the
 *  right. The status corner's lines take it too. */
export const toastClass =
  "flex min-w-0 max-w-sm items-center gap-2 rounded-lg border border-border bg-popover py-1.5 pr-1.5 pl-3 text-popover-foreground";

/** A modal backdrop. A nested modal renders none, so one scrim dims the page. */
export const scrimClass = `fixed inset-0 z-50 bg-scrim/50 ${modalPopupMotion}`;

/** A modal popup that dims while a modal nested in it is open. */
export const coveredClass =
  "after:pointer-events-none after:absolute after:inset-0 after:bg-scrim after:opacity-0 motion-safe:after:transition-opacity motion-safe:after:duration-(--duration-modal) data-nested-dialog-open:after:opacity-25 data-nested-drawer-open:after:opacity-25";

/** The close button in a dialog's or a sheet's corner, a 24px target. */
export const closeButtonClass =
  "absolute top-3 right-3 inline-flex size-6 items-center justify-center text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4";

/** A modal's viewport: it centres the popup and scrolls a tall one. */
export const modalViewportClass = "fixed inset-0 z-50 flex overflow-y-auto overscroll-contain p-4";

/** A dialog's or an alert dialog's popup. */
export const dialogPopupClass = `relative m-auto grid w-full gap-4 rounded-xl border bg-popover p-6 text-popover-foreground shadow-dialog outline-hidden sm:max-w-lg ${modalPopupMotion} ${coveredClass}`;

/** A list entry the keyboard or the pointer highlights: the highlight step, with an edge, in the
 *  one highlight shape (GP3). */
export const highlightClass =
  "rounded-md data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:inset-ring data-highlighted:inset-ring-muted-foreground";

/** An option in a select's or a combobox's list, with room on the right for its check. */
export const listItemClass = `relative flex h-control-sm w-full cursor-default items-center gap-2 pr-8 pl-2 text-sm outline-hidden select-none ${highlightClass} data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4`;
