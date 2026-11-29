// Class names the overlays share: the three fades and the toast's surface, which the status corner
// draws at first paint. A modal's and a list's parts are in overlay-parts.ts.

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
