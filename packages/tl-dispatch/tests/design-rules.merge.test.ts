import { describe } from "bun:test";
import { type AllowedControl, controlTests, type RefusedControl } from "./design-rows";

// A `cn` call gives the element the classes cn keeps, so each row here reads as cn's output does
// as a plain class list.
const REFUSED: readonly RefusedControl[] = [
  // `cn` merges its classes: a later colour for every edge drops a neutral left colour, even
  // under a condition (`keeps` in stripes.ts).
  [
    "tsx",
    '<p className={cn("border-l-4 border-l-border", "border-primary")} />',
    "coloured left border",
  ],
  [
    "tsx",
    '<p className={cn("border-l-4 border-l-border", c && "border-primary")} />',
    "coloured left border",
  ],
  [
    "tsx",
    '<p className={cn("border-l-4 border-l-border", "border-input", "border-primary")} />',
    "coloured left border",
  ],
  // The outermost merging call merges what an inner one holds.
  [
    "tsx",
    '<p className={cn(cn("border-l-4 border-l-border"), "border-primary")} />',
    "coloured left border",
  ],
  // A later `border-l` or `border-l-*` width drops a reset the same way.
  ["tsx", '<p className={cn("border-l-0", "border-l border-primary")} />', "coloured left border"],
  [
    "tsx",
    '<p className={cn("border-l-[0px]", "border-l-4 border-primary")} />',
    "coloured left border",
  ],
  // cn reads these modifiers in either order: the later colour drops the neutral left colour.
  [
    "tsx",
    '<p className={cn("hover:focus:border-l-4 hover:focus:border-l-border", "focus:hover:border-primary")} />',
    "coloured left border",
  ],
  [
    "tsx",
    '<p className={cn("md:hover:border-l-4 md:hover:border-l-border", "hover:md:border-primary")} />',
    "coloured left border",
  ],
  // A reset under a condition may be absent, so the width it would drop stays.
  [
    "tsx",
    '<p className={cn("border-l-4 border-primary", c && "border-0")} />',
    "coloured left border",
  ],
  // With the copy under a condition left out, a later colour still drops the sure neutral left
  // colour, and a later `border-l-*` width a sure reset.
  [
    "tsx",
    '<p className={cn("border-l-4 border-l-border", "border-primary", c && "border-l-border")} />',
    "coloured left border",
  ],
  [
    "tsx",
    '<p className={cn("border-l-0", "border-l-4 border-primary", c && "border-l-0")} />',
    "coloured left border",
  ],
];

const ALLOWED: readonly AllowedControl[] = [
  // `cn` keeps a neutral left colour that no later colour of its modifiers, as cn reads them,
  // and importance follows.
  ["tsx", '<p className={cn("border-l-4 border-primary", "border-l-border")} />'],
  ["tsx", '<p className={cn("md:border-l-4 md:border-l-border", "border-primary")} />'],
  ["tsx", '<p className={cn("border-l-4 !border-l-border", "border-primary")} />'],
  ["tsx", '<p className={cn("!border-l-0", "border-l-4 border-primary")} />'],
  // Only the words a merging call holds are merged: `clsx` merges nothing.
  [
    "tsx",
    '<p className={clsx("border-l-4 border-l-border", on && cn("p-2"), "border-primary")} />',
  ],
  ["tsx", '<p className={clsx(cn("border-l-4 border-l-border"), "border-primary")} />'],
  // Each call merges its own words, and a later copy of a word stays where an earlier copy is
  // dropped.
  ["tsx", '<p className={clsx(cn("border-l-4 border-l-border"), cn("border-primary"))} />'],
  [
    "tsx",
    '<p className={cn("border-l-4 border-l-border", "border-primary", "border-l-border")} />',
  ],
  // cn keeps a reset that a later class of another group follows, and the reset wins in the CSS.
  ["tsx", '<p className={cn("border-l-0", "border-s-4 border-primary")} />'],
  ["tsx", '<p className={cn("border-l-0 border-s-4 border-primary")} />'],
  ["tsx", '<p className={cn("!border-l-0 !border-s-4 border-primary")} />'],
  ["tsx", '<p className={cn("border-l-0", "[border-width:0_4px] border-primary")} />'],
  ["tsx", '<p className={cn("border-l-4 border-l-0", "border-s-2", "border-primary")} />'],
  // cn keeps a neutral left colour that an arbitrary colour property follows.
  ["tsx", '<p className={cn("border-l-4 border-l-border", "[border-color:var(--primary)]")} />'],
  // cn reads `border-l-[thick]` as a colour, so the later colour drops it.
  ["tsx", '<p className={cn("border-l-0", "border-l-[thick] border-primary")} />'],
  // A later `border-l-*`, `border-x-*`, `border` or `border-*` width drops the stripe's own width.
  ["tsx", '<p className={cn("border-l-4", "border-2 border-primary")} />'],
  ["tsx", '<p className={cn("border-l-4 border-primary", "border-l-0")} />'],
  ["tsx", '<p className={cn("border-l-4 border-primary", "border")} />'],
  ["tsx", '<p className={cn("border-l-4 border-primary", "border-0")} />'],
  ["tsx", '<p className={cn("border-l-4 border-primary", "border-x-0")} />'],
  // A later colour for every edge drops the stripe's colour.
  ["tsx", '<p className={cn("border-l-4 border-primary", "border-border")} />'],
  // cn keeps the last copy of a class: here the sure one.
  [
    "tsx",
    '<p className={cn(c && "border-l-border", "border-l-4 border-primary border-l-border")} />',
  ],
  // cn keeps the class either way: the sure copy when the condition fails, the later copy when it
  // holds.
  [
    "tsx",
    '<p className={cn("border-l-4 border-primary border-l-border", c && "border-l-border")} />',
  ],
  ["tsx", '<p className={cn("border-l-4 border-primary !border-l-0", c && "!border-l-0")} />'],
  [
    "tsx",
    '<p className={clsx("border-l-4 border-primary", cn("!border-l-0", c && "!border-l-0"))} />',
  ],
  ["tsx", '<p className={cn("border-s-4 border-primary border-l-0", c && "border-l-0")} />'],
];

describe("design rules on classes cn merges", () => {
  controlTests("m", REFUSED, ALLOWED);
});
