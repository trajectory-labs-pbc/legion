import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { CheckIcon, ChevronRightIcon } from "lucide-react";
import { useIsInsideModalSurface } from "#registry/legion/lib/modal-surface-context";
import { highlightClass, popupMotion } from "#registry/legion/lib/overlay-styles";
import { textVariants } from "#registry/legion/lib/typography";
import { cn } from "#registry/legion/lib/utils";
import { KbdSequence, type KeySteps } from "#registry/legion/ui/kbd";

function DropdownMenu<Payload = unknown>({ modal, ...props }: MenuPrimitive.Root.Props<Payload>) {
  const insideModalSurface = useIsInsideModalSurface();
  return <MenuPrimitive.Root<Payload> modal={modal ?? insideModalSurface} {...props} />;
}

function DropdownMenuTrigger<Payload = unknown>(props: MenuPrimitive.Trigger.Props<Payload>) {
  return <MenuPrimitive.Trigger<Payload> data-slot="dropdown-menu-trigger" {...props} />;
}

/** Class names for a menu's popup, shared with the context menu. */
const menuPopupClass = cn(
  "z-overlay max-h-(--available-height) min-w-[8rem] overflow-x-hidden overflow-y-auto rounded-md border bg-popover p-1 shadow-popover text-popover-foreground outline-hidden",
  popupMotion
);

type DropdownMenuContentProps = MenuPrimitive.Popup.Props &
  Pick<MenuPrimitive.Positioner.Props, "side" | "align" | "sideOffset" | "alignOffset">;

function DropdownMenuContent({
  className,
  side = "bottom",
  align = "center",
  sideOffset = 4,
  alignOffset = 0,
  children,
  ...props
}: DropdownMenuContentProps) {
  // z-overlay on the portal puts Base UI's modal backdrop over a sheet's scrim below.
  return (
    <MenuPrimitive.Portal className="relative z-overlay">
      <MenuPrimitive.Positioner
        className="isolate z-overlay outline-hidden"
        side={side}
        align={align}
        sideOffset={sideOffset}
        alignOffset={alignOffset}
      >
        <MenuPrimitive.Popup
          data-slot="dropdown-menu-content"
          className={cn(menuPopupClass, className)}
          {...props}
        >
          {children}
        </MenuPrimitive.Popup>
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  );
}

function DropdownMenuGroup(props: MenuPrimitive.Group.Props) {
  return <MenuPrimitive.Group data-slot="dropdown-menu-group" {...props} />;
}

// Only a row's leading element (an icon, or an avatar, dot or image in its place) is marked
// inline-start. A marked row or a checkbox row gives every unmarked row and label in its menu the
// icon's room; an unmarked leading element gives none, and a mark elsewhere drops a plain row's
// room.
const ICON_ROOM_CLASS =
  "in-[[role=menu]:has([data-icon=inline-start],[role=menuitemcheckbox])]:not-has-[[data-icon=inline-start]]:ps-8";

const ITEM_CLASS = `relative flex h-control-sm cursor-default items-center gap-2 rounded-sm px-2 text-sm outline-hidden select-none ${highlightClass} ${ICON_ROOM_CLASS} data-[disabled]:pointer-events-none data-[disabled]:opacity-disabled [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground`;

const DESTRUCTIVE_CLASS =
  "data-[variant=destructive]:text-danger data-[variant=destructive]:data-highlighted:bg-danger-tint data-[variant=destructive]:data-highlighted:text-danger data-[variant=destructive]:*:[svg]:text-danger!";

function DropdownMenuItem({
  className,
  variant = "default",
  ...props
}: MenuPrimitive.Item.Props & { variant?: "default" | "destructive" }) {
  return (
    <MenuPrimitive.Item
      data-slot="dropdown-menu-item"
      data-variant={variant}
      className={cn(ITEM_CLASS, DESTRUCTIVE_CLASS, className)}
      {...props}
    />
  );
}

function DropdownMenuLinkItem({ className, ...props }: MenuPrimitive.LinkItem.Props) {
  return (
    <MenuPrimitive.LinkItem
      data-slot="dropdown-menu-link-item"
      className={cn(ITEM_CLASS, className)}
      {...props}
    />
  );
}

// A checkbox item stays open, so several can change in one visit, and always keeps its check's room;
// a radio item closes on its choice.
function DropdownMenuCheckboxItem({
  className,
  children,
  closeOnClick = false,
  ...props
}: MenuPrimitive.CheckboxItem.Props) {
  return (
    <MenuPrimitive.CheckboxItem
      data-slot="dropdown-menu-checkbox-item"
      closeOnClick={closeOnClick}
      className={cn(ITEM_CLASS, "group ps-8", className)}
      {...props}
    >
      {/* An empty box on each row says it toggles; the check takes its place once chosen. */}
      <span className="pointer-events-none absolute start-2 flex size-3.5 items-center justify-center rounded-sm border border-input group-data-checked:border-transparent">
        <MenuPrimitive.CheckboxItemIndicator>
          <CheckIcon aria-hidden="true" className="size-4" />
        </MenuPrimitive.CheckboxItemIndicator>
      </span>
      {children}
    </MenuPrimitive.CheckboxItem>
  );
}

function DropdownMenuRadioGroup(props: MenuPrimitive.RadioGroup.Props) {
  return <MenuPrimitive.RadioGroup data-slot="dropdown-menu-radio-group" {...props} />;
}

function DropdownMenuRadioItem({
  className,
  children,
  closeOnClick = true,
  ...props
}: MenuPrimitive.RadioItem.Props) {
  return (
    <MenuPrimitive.RadioItem
      data-slot="dropdown-menu-radio-item"
      closeOnClick={closeOnClick}
      className={cn(ITEM_CLASS, "pe-8", className)}
      {...props}
    >
      <span className="pointer-events-none absolute end-2 flex size-3.5 items-center justify-center">
        <MenuPrimitive.RadioItemIndicator>
          <CheckIcon aria-hidden="true" className="size-4" />
        </MenuPrimitive.RadioItemIndicator>
      </span>
      {children}
    </MenuPrimitive.RadioItem>
  );
}

function DropdownMenuLabel({ className, ...props }: MenuPrimitive.GroupLabel.Props) {
  return (
    <MenuPrimitive.GroupLabel
      data-slot="dropdown-menu-label"
      className={cn(
        "px-2 py-1.5 text-xs font-medium text-muted-foreground",
        ICON_ROOM_CLASS,
        className
      )}
      {...props}
    />
  );
}

// A separator sits in the content, between rows or groups. It draws when a row comes anywhere
// before it and a row right after it, so none draws first, last, or twice in a row.
const SEPARATOR_CLASS =
  "-mx-1 my-1 hidden h-px bg-border [:not([data-slot=dropdown-menu-separator])~&]:has-[+:not([data-slot=dropdown-menu-separator])]:block";

function DropdownMenuSeparator({ className, ...props }: MenuPrimitive.Separator.Props) {
  return (
    <MenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      className={cn(SEPARATOR_CLASS, className)}
      {...props}
    />
  );
}

/** A menu row's key at its end, drawn as the app draws every key. */
function DropdownMenuShortcut({ className, steps }: { className?: string; steps: KeySteps }) {
  return <KbdSequence className={cn("ms-auto", className)} steps={steps} />;
}

function DropdownMenuSub(props: MenuPrimitive.SubmenuRoot.Props) {
  return <MenuPrimitive.SubmenuRoot {...props} />;
}

function DropdownMenuSubTrigger({
  className,
  children,
  ...props
}: MenuPrimitive.SubmenuTrigger.Props) {
  return (
    <MenuPrimitive.SubmenuTrigger
      data-slot="dropdown-menu-sub-trigger"
      className={cn(
        ITEM_CLASS,
        "data-popup-open:bg-accent data-popup-open:text-accent-foreground data-popup-open:inset-ring data-popup-open:inset-ring-muted-foreground",
        className
      )}
      {...props}
    >
      {children}
      <ChevronRightIcon aria-hidden="true" className="ms-auto size-4" />
    </MenuPrimitive.SubmenuTrigger>
  );
}

// At the viewport's edge a submenu shifts to stay level with its trigger; a flip would move it
// away from the pointer.
const SUBMENU_COLLISION_AVOIDANCE = { align: "shift", fallbackAxisSide: "end" } as const;

function DropdownMenuSubContent({
  className,
  side = "right",
  align = "start",
  sideOffset = 0,
  alignOffset = 0,
  ...props
}: DropdownMenuContentProps) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner
        className="isolate z-overlay outline-hidden"
        side={side}
        align={align}
        sideOffset={sideOffset}
        alignOffset={alignOffset}
        collisionAvoidance={SUBMENU_COLLISION_AVOIDANCE}
      >
        <MenuPrimitive.Popup
          data-slot="dropdown-menu-sub-content"
          className={cn(menuPopupClass, className)}
          {...props}
        />
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  );
}

/** Makes the menu or submenu directly inside it filterable: its `DropdownMenuInput` filters the
 *  items of its `DropdownMenuList`, and a submenu needs a provider of its own. */
const DropdownMenuFilter = MenuPrimitive.FilterProvider;

/** The search field at the top of a filterable menu; the arrows move through the items below. */
function DropdownMenuInput({ className, ...props }: MenuPrimitive.Input.Props) {
  return (
    <MenuPrimitive.Input
      data-slot="dropdown-menu-input"
      className={cn(
        "-mx-1 -mt-1 mb-1 h-control-sm w-[calc(100%+--spacing(2))] border-b border-border bg-transparent px-3 text-sm outline-hidden placeholder:text-muted-foreground",
        className
      )}
      {...props}
    />
  );
}

/** The items a filterable menu's input filters. */
function DropdownMenuList(props: MenuPrimitive.List.Props) {
  return <MenuPrimitive.List data-slot="dropdown-menu-list" {...props} />;
}

/** What a filterable menu says when no item matches its input. */
function DropdownMenuEmpty({ className, ...props }: MenuPrimitive.Empty.Props) {
  return (
    <MenuPrimitive.Empty
      data-slot="dropdown-menu-empty"
      className={cn(textVariants({ tone: "muted" }), "px-2 py-1.5 empty:hidden", className)}
      {...props}
    />
  );
}

export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuEmpty,
  DropdownMenuFilter,
  DropdownMenuGroup,
  DropdownMenuInput,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuLinkItem,
  DropdownMenuList,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  menuPopupClass,
};
