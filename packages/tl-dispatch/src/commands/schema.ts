import type { ComponentType } from "react";
import { DIALOG_SCOPE, type KeymapScope, type ShortcutEffect } from "@/upstream/keys";

import { browserKeeps, clashChecker, malformed, wrongChordStart } from "./keys";

/** A section of the shortcuts sheet. Declare each once: the sheet compares groups by id. */
export interface CommandGroup {
  readonly id: string;
  readonly label: string;
}

/** How far a global command reaches under open overlays. */
export type OverlayReach = "under-most" | "under-all";

/** A surface that lists commands. A button names its command, so it reads no `hideFrom`. */
type CommandCatalog = "palette" | "sheet";

export type CommandIcon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

/** A command as declared once: the fields that never change while it is mounted. */
export interface CommandDefinition {
  /** Unique in its context; the id is `<context>.<name>`. */
  name: string;
  label: string;
  /** What running it does to the reader's place, which upstream's page reads at a key press
   *  (`KeyBinding.effect`): a focus, a dialog or another page moves them; a toggle that only
   *  redraws around what they read moves nothing. */
  effect: ShortcutEffect;
  /** The key engine's syntax; the first is the one a tooltip shows. None: palette only. */
  keys?: readonly string[];
  icon?: CommandIcon;
  /** The shortcuts sheet's section; none is `DEFAULT_GROUP`. */
  group?: CommandGroup;
  destructive?: boolean;
  /** The catalogs that do not list the command; its keys still run. */
  hideFrom?: readonly CommandCatalog[];
  /** Fires while a control that takes typed text has focus; a key that types a character there
   *  still types it. */
  inEditable?: boolean;
  /** A global command's reach under our overlays; none is `under-most`. */
  overlays?: OverlayReach;
}

/** A set of commands that is live together. Each context extends one parent, up to `global`. */
export interface CommandContext {
  name: string;
  parent: string | null;
  /** The key engine's scope these commands register in: `global`, or a page's. */
  scope: KeymapScope;
  commands: readonly CommandDefinition[];
}

type ContextIds<C> = C extends {
  readonly name: infer N extends string;
  readonly commands: readonly (infer D)[];
}
  ? D extends { readonly name: infer M extends string }
    ? `${N}.${M}`
    : never
  : never;

/** Every command id of a catalog's contexts, `<context>.<name>`: a typo fails the type check. */
export type CommandIdOf<Contexts extends readonly CommandContext[]> = ContextIds<Contexts[number]>;

export interface CatalogCommand extends CommandDefinition {
  id: string;
  context: string;
}

export interface Catalog<Id extends string = string> {
  context(name: string): CommandContext;
  command(id: Id): CatalogCommand;
  /** A command by an id read at run time, such as a key binding's. */
  find(id: string): CatalogCommand | undefined;
  commandsOf(context: string): readonly CatalogCommand[];
}

export class CatalogError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(`The command catalog is invalid:\n- ${problems.join("\n- ")}`);
  }
}

const NAME = /^[a-z][a-z0-9-]*$/;
const ROOT = "global";

interface CatalogKey {
  command: CatalogCommand;
  keys: string;
}

function chainOf(contexts: ReadonlyMap<string, CommandContext>, name: string): string[] | string {
  const chain: string[] = [];
  let current: string | null = name;
  while (current !== null) {
    if (chain.includes(current))
      return `context "${name}" has a cycle: ${chain.join(" > ")} > ${current}`;
    const context = contexts.get(current);
    if (context === undefined)
      return `context "${chain.at(-1)}" extends "${current}", which does not exist`;
    chain.push(current);
    current = context.parent;
  }
  if (chain.at(-1) !== ROOT) return `context "${name}" does not reach "${ROOT}"`;
  return chain;
}

/**
 * Each pair of a key of `held` and a key of `incoming` that clash, as the key engine matches
 * them. Two keys of one command clash only when one starts the other, which then never runs.
 */
function clashesBetween(
  held: readonly CatalogKey[],
  incoming: readonly CatalogKey[],
  clash: (held: string, keys: string, startsOnly?: boolean) => boolean
): [CatalogKey, CatalogKey][] {
  return held.flatMap((other) =>
    incoming
      .filter((key) => clash(other.keys, key.keys, other.command === key.command))
      .map((key): [CatalogKey, CatalogKey] => [other, key])
  );
}

/** Builds the catalog, or throws one error that names every problem. */
export function createCatalog<const Contexts extends readonly CommandContext[]>(
  declared: Contexts
): Catalog<CommandIdOf<Contexts>> {
  const problems: string[] = [];
  const contexts = new Map<string, CommandContext>();
  for (const context of declared) {
    if (!NAME.test(context.name)) problems.push(`context name "${context.name}" is not kebab-case`);
    if (contexts.has(context.name)) problems.push(`context "${context.name}" is declared twice`);
    contexts.set(context.name, context);
  }
  const root = contexts.get(ROOT);
  if (root === undefined) problems.push(`no "${ROOT}" context`);
  else if (root.parent !== null) problems.push(`"${ROOT}" extends "${root.parent}"`);

  const commands = new Map<string, CatalogCommand>();
  const keysOf = new Map<string, CatalogKey[]>();
  for (const context of contexts.values()) {
    if (context.scope === DIALOG_SCOPE) {
      problems.push(
        `context "${context.name}" registers in the dialog scope: an overlay has no commands of its own yet`
      );
    }
    if (context.name !== ROOT && context.parent === null) {
      problems.push(`context "${context.name}" extends nothing`);
    }
    const own: CatalogKey[] = [];
    for (const definition of context.commands) {
      const id = `${context.name}.${definition.name}`;
      if (!NAME.test(definition.name)) problems.push(`command name "${id}" is not kebab-case`);
      if (definition.overlays !== undefined && context.name !== ROOT) {
        problems.push(`"${id}": only a global command reaches under overlays`);
      }
      if (commands.has(id)) problems.push(`two commands are named "${id}"`);
      const command: CatalogCommand = { ...definition, id, context: context.name };
      commands.set(id, command);
      for (const keys of definition.keys ?? []) {
        const refused = malformed(keys) ?? wrongChordStart(keys);
        if (refused !== undefined) problems.push(`"${id}": ${refused}`);
        else if (browserKeeps(keys)) problems.push(`"${id}": the browser keeps "${keys}"`);
        else own.push({ command, keys });
      }
    }
    keysOf.set(context.name, own);
  }

  const chains = new Map<string, readonly string[]>();
  for (const name of contexts.keys()) {
    const chain = chainOf(contexts, name);
    if (typeof chain === "string") problems.push(chain);
    else chains.set(name, chain);
  }

  // Two contexts are live together when one is on the other's chain, or both register in one
  // engine scope, where the first registered of two equal keys wins.
  const names = [...chains.keys()];
  const together = (a: string, b: string) =>
    a === b ||
    chains.get(a)?.includes(b) === true ||
    chains.get(b)?.includes(a) === true ||
    contexts.get(a)?.scope === contexts.get(b)?.scope;
  const reported = new Set<string>();
  const clash = clashChecker();
  for (const [index, a] of names.entries()) {
    for (const b of names.slice(index)) {
      if (!together(a, b)) continue;
      const held = keysOf.get(a) ?? [];
      const pairs =
        a === b
          ? held.flatMap((key, at) => clashesBetween(held.slice(0, at), [key], clash))
          : clashesBetween(held, keysOf.get(b) ?? [], clash);
      for (const [first, second] of pairs) {
        const pair = [first.command.id, second.command.id].sort().join("|");
        if (reported.has(pair)) continue;
        reported.add(pair);
        problems.push(
          `"${first.command.id}" (${first.keys}) and "${second.command.id}" (${second.keys}) are live together and one press sequence matches both, or one starts the other`
        );
      }
    }
  }
  if (problems.length > 0) throw new CatalogError(problems);

  return {
    context(name) {
      const context = contexts.get(name);
      if (context === undefined) throw new Error(`no context "${name}"`);
      return context;
    },
    command(id) {
      const command = commands.get(id);
      if (command === undefined) throw new Error(`no command "${id}"`);
      return command;
    },
    find: (id) => commands.get(id),
    commandsOf: (context) =>
      [...commands.values()].filter((command) => command.context === context),
  };
}

/** A command with its live state: what keys, buttons, the palette and the sheet all read. */
export interface CommandSpec {
  command: CatalogCommand;
  label: string;
  effect: ShortcutEffect;
  enabled: boolean;
  /** The gate read at the press (`CommandState.when`). */
  when?: () => boolean;
  run: () => void;
}

/** A context's specs: each of its commands once, in the catalog's order. */
export type CommandSpecs = readonly CommandSpec[];

/** Whether the command can run now: its gate, then what the press shows. */
export const canRun = (spec: CommandSpec): boolean => spec.enabled && spec.when?.() !== false;

/** Runs the command unless its gate is shut. Every surface runs a command through this. */
export function runCommand(spec: CommandSpec): boolean {
  if (!canRun(spec)) return false;
  spec.run();
  return true;
}
