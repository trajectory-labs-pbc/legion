---
name: ui-design-system
description: "Use when you build or review a page, a layout, a list, a menu, an overlay, a component or any visual change in packages/tl-dispatch or packages/ui: the layout and interaction rules taken from Linear, the theme tokens, and the rules for components and values."
---

# The design system

tl-dispatch follows Linear's layout and interaction as closely as the theme allows. The theme wins where the two differ; its fixed choices are in `references/tokens.md`. Where another written rule disagrees with these, these hold. A change to a fixed choice or to a rule waits for the maintainer's decision, recorded before the change. Where a test disagrees with a rule here, never weaken the test: say so in the pull request.

## How the rules are written

- Each rule has an ID and one home: the reference that states it. Another file cites the ID and never states the rule again. A reviewer cites the ID of each rule a change breaks.
- The references hold the standing rules. A standing rule holds on code in the tree, names a check that exists, and has at most 60 words, its check included.
- `references/build-list.md` holds the rules for parts that are not built yet, by part. When a part and its test land, its rules move to their reference, under the same IDs. `packages/tl-dispatch/tests/rule-shape.test.ts` holds the cap, a check in each standing rule and none owed, one home per ID, a marker it can read, and a rule in each file; `packages/tl-dispatch/tests/skill-paths.test.ts` holds each path a rule names.
- A rule names the Linear surface it comes from where it has one, the pages it applies to when it does not hold on every page the fork draws (an upstream view the app shows is not one), and its check.
- The check names the cheapest layer that holds the rule first, in this order: the type check (`tsc`), the lint (`bun run lint`), a test, and last a reviewer. When a small test can hold a rule, the test comes with the rule.
- A test that a standing rule needs and does not have is in the build list's "Owed tests", with each place the tree breaks the rule today. Write it with the first change that needs it; until then a reviewer holds the rule.
- A retired ID is never used again.

## Read first

- `references/tokens.md` before you choose a colour, a surface, a size or a type style (TK).
- `references/components-and-values.md` before you use, change or add a part, an icon or a value (CP, VA).
- `references/frame-and-lists.md` when you build the frame, a page, a list, a board or a group header (FR, LR).
- `references/surfaces-and-type.md` when you choose a surface, a border, a height, a spacing or a type style (SU, TY).
- `references/records-and-status.md` when you build a record's page, a peek, a property, a status, a priority or a form (IV, SP, IE, FM).
- `references/keyboard-and-feedback.md` when you add a key, a menu, a cursor, a pointer target, an empty state, an error state, a toast, motion or focus (KB, CX, PT, ES, ER, TO, MO, FO).
- `references/build-list.md` when you build a part that is not built yet: it holds that part's rules and the tests owed.
- `.agents/skills/commands/SKILL.md` for how keys, buttons and menu rows read the command catalog.
- `.agents/skills/react-quality/SKILL.md` for the code bar of each component.

## When no rule decides

Apply these in order; the first that decides wins.

1. The content comes first: the frame, the bars and the lines recede, and what is not the main content or the main action is not shown at rest.
2. Do less, and do it well. A part, an option or a prop that no caller uses is not added.
3. One way to do each thing: a strong default, not a setting.
4. Speed first: a key for each frequent action, a write that shows at once, no wait for the reader's own change.

If none decides, do what Linear does. If that does not decide, ask the maintainer, and record the answer as a rule.

## Before a pull request

Check the change against these rules first; they are the ones a change breaks most often.

- Tokens only: TK1, SU6, TY2, MO2.
- Type from the recipes, heading levels from nesting, and `Text` as one run: TY4, TY12, TY13.
- Values through value parts, and missing values as the part draws them: VA1, VA2.
- One filled button, and a tooltip on each icon-only button: CP12, KB6.
- Loading, empty and error states: ES1, ES4, ES7, ER1.
- The right surface for the task: SU7.
- Keys from the catalog, Escape closes, focus shows: KB2, FO1, FO3.
- No shadow at rest, no coloured stripe: SU1, SU2.
- Rows, the reading pane and the select box: LR1, IV8, IV12 to IV15, LR6.
- Long values bound, no sideways scroll and no clip: TY15, FR18, FR19.
- Each fact once, and the page reads at a glance: FR12, FR13.
- Writes through `useWrite`, with Undo or a question: IE5 to IE8, IE10, IE11.
- The part is in the right package and layer: CP4, CP5.
- A light and a dark screenshot of each page the change draws.

## Checks

- `bun run test` in `packages/tl-dispatch`: the design-rule tests (`tests/design-rules.ts`), the layering test and the other tests each rule's check names.
- `bun run lint` in each package: the Biome rules that a rule's check names.
- `bun run test` in `packages/ui`: `packages/ui/src/styles/styles.test.ts`, whose checks `packages/ui/README.md` lists. Run it after a token change.
- A check that names a row ID (INB-23, MLP-20) names a row of `packages/tl-dispatch/tests/parity/`, and the test that row cites holds the rule.
- A reviewer checks each rule that no test holds: `rg 'Check: reviewer' -g '!build-list.md' .agents/skills/ui-design-system/references` lists the rules a reviewer alone holds.
