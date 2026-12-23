---
name: commands
description: "Use when you add, change or show a key binding, a palette row, a menu row or a button that runs an action in packages/tl-dispatch: the command catalog, CommandButton, HotkeyTooltip, scopes and overlays, and the shortcuts sheet."
---

# Commands in tl-dispatch

One catalog declares every action of the app once. Keys, buttons, tooltips, menus, the palette and the shortcuts sheet all read it. The code is in `packages/tl-dispatch/src/commands`.

## The rules

1. Declare a command once, in the catalog. Never bind a key in a component, and never write a key chip by hand.
2. A command takes callbacks named for what they do (`goTo`, `createIssue`). Code in `src/commands` never imports the router, `src/shell` or a feature. `tests/layering.test.ts` refuses it.
3. One gate per command: `enabled`. Keys, buttons, the palette and the sheet all obey it. Never test a permission or a state at the call site. The one second gate is `when`, for a command that follows the focus: a key reads it as it is pressed, and a surface as it runs the command, but no surface draws it (see "Scopes and overlays").
4. Register one command for the record in view or the highlighted row. Never one command per record (`delete-${id}`).
5. Put all the keys of one action in one command: `keys: ["j", "ArrowDown"]`. A tooltip shows the first key; the sheet shows all.
6. A chord starts with `g` (go to a page), `n` (open a create form) or `t` (open a part of the issue in view, as upstream's tabs do). `o` alone opens a row's page, so no key sequence starts with `o`. The catalog refuses any other first step.
7. Do not bind a key the browser keeps. The catalog refuses each key in `BROWSER_KEYS` (`src/commands/keys.ts`).
8. An action with no safe key has no key. It is a palette command: `keys` empty or absent.
9. A label follows TY8 in `.agents/skills/ui-design-system/references/surfaces-and-type.md`. The same label shows on every surface.

## The catalog

`src/commands/app-catalog.ts` holds `APP_CONTEXTS`. A context is a set of commands that are live together:

| Field | Meaning |
| --- | --- |
| `name` | Kebab-case. The command id is `<context>.<name>`. |
| `parent` | The context it extends. Every chain ends at `global`. |
| `scope` | The key engine's scope it registers in: `global`, or a page's. The catalog refuses `dialog`: an overlay has no commands of its own yet. |
| `commands` | Each `CommandDefinition`: `name`, `label`, `effect`, `keys`, `icon`, `group`, `destructive`, `hideFrom`, `inEditable`, `overlays`. |

`CommandId` is typed from the catalog, so a wrong id fails `tsc`. `createCatalog` checks the whole catalog when the module loads, and throws one `CatalogError` that lists every problem: a name that is not kebab-case, two commands with one id, a broken or cyclic chain, two keys live together that one press sequence matches or where one starts the other, a bad chord prefix, a browser key, a key the engine cannot read, and `overlays` on a command outside `global`. Every test that imports the catalog fails on a clash.

`hideFrom` lists the catalogs that do not list the command (`"palette"`, `"sheet"`). Its keys still run. A button that names the command ignores `hideFrom`.

`effect` says what the command does to the reader's place, which upstream's page reads at each key press. Write `"moves the reader"` when it moves the focus, opens a dialog or goes to another page, and `"moves nothing"` when it only redraws around what the reader reads. A `CommandState` gives its own when the command does another thing in a frame.

`COMMAND_GROUPS` in `groups.ts` holds the sheet's sections. Declare a group once there.

`NAV_DESTINATIONS` in `destinations.ts` is the table of pages the sidebar lists and `g` chords open. Each entry, under its name, gives the route (from `src/navigation/routes.ts`), the label, the icon and the letter after `g`. The sidebar and the chords read the same entry, in the table's order. An entry adds a `go-<name>` command to the global context.

## Add a command

1. Add the definition to its context in `app-catalog.ts`. Add a context with a `parent` if no context fits.
2. In the feature, declare its actions hook with `defineActions(appCatalog, "<context>", build)`. `build` returns a `CommandState` (`run`, and optional `enabled`, `label` and `effect`) for each command of the context. The type check refuses a missing or an unknown name.
3. Call the hook once where the record is in view, and pass its result to `useRegisterCommands(appCatalog, "<context>", specs)`. 
4. Show it with `CommandButton`, or wrap a control in `HotkeyTooltip`. Read its key with `useCommandShortcut`.
5. Run `bun run test src/commands` and `bun run typecheck` in `packages/tl-dispatch`.

`src/shell/global-commands.ts` is the example: the shell passes its actions, and an absent action shuts its command's gate.

## Show a command

`packages/tl-dispatch/README.md` ("Commands") describes `useCommand`, `useCommandShortcut`, `commandStore.run`, `CommandButton` and `HotkeyTooltip`. What it leaves out:

- Leave `showIfDisabled` off on a primary `CommandButton`: a greyed primary button looks broken. A destructive command draws as destructive. An icon-only button is ghost and takes its `aria-label` from the label.
- `HotkeyTooltip` wraps any control and sets its `aria-keyshortcuts`.
- `useCommand(id)` returns `undefined` before the command's context mounts.
- `useCommandShortcut(id)` gives the chips of the first key only, and none for a dead key, which would mislead.

## Scopes and overlays

The app compiles the catalog to upstream's key engine (`@upstream-dispatch/features/shell/keymap`, through the seam file `src/upstream/keys.ts`). `src/commands/engine-stack.ts` follows the engine's scope stack and the overlays over the page, and `bindings.ts` writes a context's commands as the engine's bindings.

- `src/commands/focused-overlay.ts` reads the overlays from the DOM, by the `data-slot` of a `packages/ui` popup, in the order the page stacks them: each open dialog, alert dialog and sheet, then each menu, popover or select the focus is inside. A tooltip or hover card is none. The page's keys and the global ones stop under them.
- An overlay is one of three kinds. A `passthrough` one lets the global commands run: a popup with the `data-global-keys` attribute, as the navigation drawer's has. An `alert-dialog` stops every command. Any other stops all but the `under-all` ones.
- `overlays: "under-all"` lets a global command run under every overlay but an alert dialog. No command of the catalog runs while one of upstream's own dialogs is open. `help` (`?`) uses it.
- Never turn a command off in a component by checking focus or DOM roles: the engine does it once, for every command. Never deactivate a scope when an overlay opens. Closing the overlay brings the scope back, and focus returns to where it was.
- The exceptions are the keys that move by the focus: a list's (the arrows only while it is in the list, Escape back to a row), which `parts/list` reads in `when`, and the search box's Escape, which `parts/search-box` reads in `when`, each at the press. Never copy the focus into state for `enabled`: a removed node fires no `focusout`, so the copy goes stale. It holds until shared list commands in `src/commands` take these keys.
- A key that a focused text control takes (letters, `/`) does not fire there. `inEditable: true` is for the few commands that must, such as `$mod+k`.

## The shortcuts sheet

`packages/tl-dispatch/README.md` ("Commands") says where `?` opens `ShortcutsSheet`, what it lists and hides, and which keys act while it is open. Beside the catalog's commands, it lists upstream's bindings by scope.

`UPSTREAM_LABELS` in `upstream-labels.ts` relabels an upstream binding whose own label does not fit the sheet, by `scope:id`.

## Checks

- `src/commands/schema.test.ts`: the app's catalog and the catalog's load-time refusals. `upstream-keys.test.ts`: parity with the keys upstream's shell binds, and clashes with upstream's page keys. `catalog.test.ts`: the typed command ids.
- `src/commands/bindings.test.tsx`, `key-engine.test.tsx`, `engine-stack.test.ts`: registration, gates, chords and overlay reach.
- `command-button.test.tsx`, `hotkey-tooltip.test.tsx`, `shortcuts-sheet.test.tsx`: the surfaces.
- A reviewer checks that a new action has one catalog entry, one gate, and no key chip or `useKeymap` call in a component.

For the look of buttons, menus and key chips, read `.agents/skills/ui-design-system/SKILL.md`. For links and page moves, read `.agents/skills/navigation/SKILL.md`.
