import { describe } from "bun:test";
import { type AllowedControl, controlTests, type RefusedControl } from "./design-rows";

// A `cn` call gives the element the classes cn keeps, so each row here reads as cn's output does
// as a plain class list.
const REFUSED: readonly RefusedControl[] = [
  // cn reads a class's modifiers in any order: the later colour drops the neutral left colour.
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
];

const ALLOWED: readonly AllowedControl[] = [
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
  // A later width for the left edge drops the stripe's own width.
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
];

describe("design rules on classes cn merges", () => {
  controlTests("m", REFUSED, ALLOWED);
});
