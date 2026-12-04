import type { ShortcutEffect } from "@/upstream/keys";

import type { Catalog, CommandSpec, CommandSpecs } from "./schema";

/** What a feature gives for one command, read afresh on every render. */
export interface CommandState {
  /** The one gate, honoured by keys, buttons, the palette and the sheet. Default `true`. */
  enabled?: boolean;
  /**
   * What only the moment of the press shows, such as where the focus is, read by a key, and by any
   * surface, as it runs the command. A key it shuts stays the browser's. Default open.
   */
  when?: () => boolean;
  /** A label that follows the state, such as a toggle naming what it opens; default the catalog's. */
  label?: string;
  /** An effect that follows the state, as the label does; default the catalog's. */
  effect?: ShortcutEffect;
  run: () => void;
}

/** The names of a context's commands, read from the catalog's ids. */
type CommandNamesIn<
  Id extends string,
  Context extends string,
> = Id extends `${Context}.${infer Name}` ? Name : never;

/**
 * Declares a feature's actions hook for one context, `useXActions(record)`. `build` returns
 * a state for every command of the context, by name: the type check refuses a missing or an
 * unknown name, and the first call checks again for a catalog the type check cannot see.
 */
export function defineActions<Id extends string, const Context extends string, Record_>(
  catalog: Catalog<Id>,
  context: Context,
  build: (record: Record_) => { readonly [Name in CommandNamesIn<Id, Context>]: CommandState }
): (record: Record_) => CommandSpecs {
  const commands = catalog.commandsOf(context);
  const names = new Set(commands.map((command) => command.name));
  let checked = false;
  return (record) => {
    const states: Readonly<Partial<Record<string, CommandState>>> = build(record);
    if (!checked) {
      const missing = [...names].filter((name) => states[name] === undefined);
      const extra = Object.keys(states).filter((name) => !names.has(name));
      if (missing.length > 0 || extra.length > 0) {
        throw new Error(
          `actions of "${context}": missing [${missing.join(", ")}], not in the catalog [${extra.join(", ")}]`
        );
      }
      checked = true;
    }
    return commands.map((command): CommandSpec => {
      const state = states[command.name];
      if (state === undefined) throw new Error(`actions of "${context}" lost "${command.name}"`);
      return {
        command,
        label: state.label ?? command.label,
        effect: state.effect ?? command.effect,
        enabled: state.enabled ?? true,
        ...(state.when === undefined ? {} : { when: state.when }),
        run: state.run,
      };
    });
  };
}
