---
name: react-quality
description: "Use when you write or review TypeScript or React code in packages/tl-dispatch or packages/ui: the code bar for casts, refs, context values, typed maps, comments, parity tests, timers and listeners, nested components, branches in JSX, constants, reads and file names, each rule with a bad and a good example."
---

# The code bar

Each rule below holds for every file this repository adds under `packages/tl-dispatch` and `packages/ui` (rule 13 also in the fork's other folders). A reviewer blocks a change that breaks one. Upstream's own files keep upstream's rules.

## 1. No casts

A cast tells the type check to stop checking. Use a type guard, `satisfies`, a generic, or a typed parser at the boundary. This covers `as T`, `as unknown as T`, the non-null `!`, and `// @ts-ignore`. `as const` is not a cast.

The rule is for source files. A test may cast a DOM query (`as HTMLElement`) or a fixture. A few source files under `src/loading`, `src/commands` and `src/navigation` cast where the types cannot state the relation: add no new cast, and give one you cannot avoid a one-line comment that says why. `bun run lint` fails on the non-null `!` and on `// @ts-ignore` (Biome's `noNonNullAssertion` and `noTsIgnore`, errors in `packages/tl-dispatch/biome.json`). Nothing checks `as T` or `as unknown as T`, so a reviewer refuses those two.

```ts
// Bad
const params = match.params as { key: string };
const row = rows.find(isOpen)!;

// Good
if (!isParamsOf(page.path, match.params)) throw new Error(`the address is not on ${page.path}`);
const row = rows.find(isOpen);
if (row === undefined) return null;
```

## 2. No ref writes during render

Render must be pure: React may render twice or throw a render away. Write a ref in an effect or an event handler, never in the component body.

```tsx
// Bad
const latest = useRef(onSave);
latest.current = onSave;

// Good
const latest = useRef(onSave);
useLayoutEffect(() => {
  latest.current = onSave;
});
```

## 3. No state mirrored in refs

A value that render shows lives in state, or is derived from props and state during render. A ref holds only what render never reads: a DOM node, a timer, the latest callback for a subscription. A ref copy of state goes stale and hides an update.

```tsx
// Bad
const [open, setOpen] = useState(false);
const openRef = useRef(open);
useEffect(() => {
  openRef.current = open;
}, [open]);
const toggle = useCallback(() => setOpen(!openRef.current), []);

// Good
const [open, setOpen] = useState(false);
const toggle = useCallback(() => setOpen((current) => !current), []);
```

## 4. Stable context values

A provider whose `value` is a new object on each render re-renders every consumer on each render. Memoize the value, or provide a value that is already stable (a store, a setter).

```tsx
// Bad
<LayoutContext.Provider value={{ sidebar, setSidebar }}>{children}</LayoutContext.Provider>

// Good
const value = useMemo(() => ({ sidebar, setSidebar }), [sidebar]);
<LayoutContext.Provider value={value}>{children}</LayoutContext.Provider>
```

## 5. Typed maps over Object.fromEntries

`Object.fromEntries` returns `{ [key: string]: T }`: the key type is lost, and a missing key reads as `T`. Write the map as a literal checked with `satisfies Record<Key, T>`, or use a `Map` and handle the missing key.

```ts
// Bad
const NAV_DESTINATIONS = Object.fromEntries(rows.map((row) => [row.name, row]));

// Good
export const NAV_DESTINATIONS = {
  inbox: { route: routes.inbox.home, label: "Inbox", icon: InboxIcon, key: "i" },
  agents: { route: routes.agents.list, label: "Agents", icon: BotIcon, key: "a" },
} as const satisfies Readonly<Record<string, NavDestination>>;

const byName = new Map(list.map((spec) => [spec.command.name, spec]));
const spec = byName.get(name);
if (spec === undefined) throw new Error(`no command "${name}"`);
```

## 6. Thin comments that never cite issue numbers

A comment says why the code is as it is, in one short line where possible. It never restates the code, never tells history, and never cites an issue, a pull request or a tracker key: those belong in the commit message.

```ts
// Bad
// Fixes #412: we used to read the label here, which broke the sheet (see ABC-123).
// Loop over the bindings and register each one.

// Good
// The engine copies a binding's label when it registers, so a new label registers again.
```

## 7. Tests that name parity IDs

A rebuilt page keeps everything upstream's page did. Each action, key, URL form, view state and live update of the page has a parity ID: a short prefix for the view it covers, and a number (`MLP-01`). Its test name starts with the ID, so one search for the prefix lists what the page keeps. The page's parity list, `packages/tl-dispatch/tests/parity/<page>.md`, has one row for each ID, with its region; `packages/tl-dispatch/tests/parity/shell.md` lists the shell's duties the same way. `bun run check:parity` (`packages/tl-dispatch/scripts/check-parity.ts`) holds the lists to the tests; `packages/tl-dispatch/README.md`, "Checks", gives its rules and marks.

```ts
// Bad
test("works", async () => { ... });

// Good
test("MLP-01 code -> lookup -> Approve posts the looked-up code", async () => { ... });
test("MLP-02 a refused lookup shows the server's reason under the field", async () => { ... });
```

A port of an upstream test keeps upstream's assertion and adds the ID. A new parity item gets the number after the highest one in the page's list, and its row in the same change.

## 8. A component's timers and listeners live in a named hook or a ref callback

A component starts no timer and adds no listener or observer in a bare effect: it calls a named hook that also cleans up, or uses a ref callback that returns its cleanup.

A subscription is a listener. The design rules (`packages/tl-dispatch/tests/design-rules.ts`) refuse a `useEffect`, `useLayoutEffect` or `useInsertionEffect` in a component whose callback calls `setTimeout`, `setInterval`, `requestAnimationFrame`, `requestIdleCallback`, `addEventListener`, `addListener`, `subscribe` or `observe`, or constructs a class whose name ends in `Observer`. A component there is a function declaration, function expression or arrow whose own name, or the name of the variable it initialises, starts with a capital, read through any call around it, such as `memo(...)`, `forwardRef(...)` or a call of the function itself, and through `as`, `satisfies`, `!`, `<T>` or parentheses; or any function written in a file's `export default` itself, through those calls and wrappers, whatever its own name, except a function declaration whose name does not start with a capital. The rule reads the whole callback, so it also refuses an effect that only stores a handler that makes one of those calls later.

A reviewer reads the rest: a component written as an object method or property, assigned to a variable declared elsewhere, or exported by name (`export default page`), an effect in a function nested inside a component, a listener set by assignment, such as `query.onchange = go`, another call that starts a timer or a listener, and a helper that the callback calls, which hides what it starts.

```tsx
// Bad
function PageFallback() {
  const [due, setDue] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setDue(true), SKELETON_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);
  return due ? <PageSkeleton label="Loading the page" /> : null;
}

// Good
function useSkeleton(waiting: boolean): boolean {
  const [shownAt, setShownAt] = useState<number>();
  useEffect(() => {
    if (waiting && shownAt === undefined) {
      const timer = setTimeout(() => setShownAt(Date.now()), SKELETON_DELAY_MS);
      return () => clearTimeout(timer);
    }
    // ...
  }, [waiting, shownAt]);
  return shownAt !== undefined;
}

function PageFallback() {
  return useSkeleton(true) ? <PageSkeleton /> : null;
}
```

The whole hook, with the hold that keeps a shown skeleton up for a moment, is in `packages/tl-dispatch/src/loading/page-skeleton.tsx`.

## 9. No component defined inside another

A component defined in another's body is a new type on each render: React drops its state and its DOM each time. Define every component at the top level of its module. `bun run lint` fails on one (Biome's `noNestedComponentDefinitions`, an error in `packages/tl-dispatch/biome.json` and `packages/ui/biome.json`).

```tsx
// Bad
function List({ rows }: { rows: Row[] }) {
  function Item({ row }: { row: Row }) {
    return <li>{row.title}</li>;
  }
  return <ul>{rows.map((row) => <Item key={row.id} row={row} />)}</ul>;
}

// Good
function Item({ row }: { row: Row }) {
  return <li>{row.title}</li>;
}

function List({ rows }: { rows: Row[] }) {
  return <ul>{rows.map((row) => <Item key={row.id} row={row} />)}</ul>;
}
```

## 10. A branch in JSX is a ternary or a named component

Write `cond ? <A /> : null`, never `cond && <A />`: a `0` or an empty string on the left renders as text. A branch of more than one element, or one kept in a `const`, becomes a named component with an early return. `bun run lint` fails on `&&` in tl-dispatch (Biome's `noLeakedRender`); in `packages/ui`, whose generated parts still write it, a reviewer refuses a new one.

```tsx
// Bad
{count && <Count value={count} />}
const footer = open ? (<><Separator /><Actions /></>) : null;

// Good
{count > 0 ? <Count value={count} /> : null}
function Footer({ open }: { open: boolean }) {
  if (!open) return null;
  return (<><Separator /><Actions /></>);
}
```

## 11. What does not change is outside the component

A value that does not depend on props or state lives at the module's top level: static JSX, a constant table, and an object or array default. A default written in the parameter list (`rows = []`) is a new value on each render, which breaks a memo and a dependency list.

```tsx
// Bad
function Picker({ options = [] }: { options?: Option[] }) {
  const empty = <p>No options</p>;
  // ...
}

// Good
const NO_OPTIONS: readonly Option[] = [];
const EMPTY = <p>No options</p>;
function Picker({ options = NO_OPTIONS }: { options?: readonly Option[] }) {
  // ...
}
```

## 12. Reads start together

A page starts its independent reads at the same time: the route's `prefetch` starts every first read of the page (`.agents/skills/navigation/SKILL.md`), and a part never waits for one read to start a read that does not need its answer. A filter, a sort or a tab change keeps the old view until the new one is ready (ES5 in `.agents/skills/ui-design-system/references/keyboard-and-feedback.md`).

```tsx
// Bad: the labels wait for the issue for no reason
const issue = useRead(issueQuery(key));
const labels = useRead({ ...labelsQuery(project), enabled: issue.state === "ready" });

// Good
const issue = useRead(issueQuery(key));
const labels = useRead(labelsQuery(project));
```

## 13. File and folder names are kebab-case

Each file and folder in a folder the fork owns (a line that ends in `/` in `.github/fork-allowlist.txt`: `packages/tl-dispatch`, `packages/ui`, the fork's skills, and each folder added later) has a kebab-case name: lowercase words with dashes. The names in the code keep their usual case. A disk that ignores case (macOS, Windows) cannot see a rename that changes only the case, so git and the imports break; a lowercase name cannot hit that. Four names keep the case that a tool or a convention reads: `README.md`, `AGENTS.md`, `SKILL.md` and `Dockerfile`. Upstream's files keep upstream's names, so the daily sync stays cheap; upstream code copied into a fork folder takes a kebab-case name (`packages/tl-dispatch/tests/map/copies.json` pairs each copy with its upstream file). `packages/tl-dispatch/tests/file-names.test.ts` fails on an uppercase letter in a name in those folders, and on a name under `packages/tl-dispatch/src` that is not kebab-case.

```text
Bad:  src/features/inbox/AskCard.tsx           export function AskCard
      src/data/useAnswerFormFocus.ts           export function useAnswerFormFocus
Good: src/features/inbox/ask-card.tsx          export function AskCard
      src/data/use-answer-form-focus.ts        export function useAnswerFormFocus
```

## Checks

- `bun run typecheck` and `bun run lint` (Biome) in the package. A `biome-ignore` needs a reason after the colon that names what stands in for the rule.
- A reviewer reads the diff for each rule above and cites its number.
