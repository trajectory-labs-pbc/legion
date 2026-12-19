import type { ShortcutEffect } from "@/upstream/keys";

import type { Catalog, CommandSpec, CommandSpecs } from "./schema";

export interface CommandState {
  enabled?: boolean;
  /**
   * What only the moment of the press shows, such as where the focus is, read by a key, and by any
   * surface, as it runs the command. A key it shuts stays the browser's. Default open.
   */
  when?: () => boolean;
  label?: string;
  effect?: ShortcutEffect;
  run: () => void;
}

type CommandNamesIn<
  Id extends string,
  Context extends string,
> = Id extends `${Context}.${infer Name}` ? Name : never;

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
