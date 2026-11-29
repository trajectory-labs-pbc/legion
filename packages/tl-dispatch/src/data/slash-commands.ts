import { useState } from "react";

import type { AgentStreamCommand } from "@/upstream/contract";

// Upstream's live view keeps these rules private to its composer (`AgentThread.tsx`:
// `slashAtCaret`, `slashFormatter`, `matchingCommands`), so they are copied here as they are.

/** The most commands the list shows at once: a session with every skill installed lists
 *  hundreds, and the person narrows them by typing. */
const SHOWN_COMMANDS = 50;

/** How the session names a skill: `skill:<name>`. Anchored, so only the prefix goes. */
const SKILL_PREFIX = /^skill:/u;

/** The `/` token the caret sits in: where it starts and ends, and what follows the slash up to
 *  the caret. */
export interface SlashToken {
  readonly offset: number;
  readonly end: number;
  readonly query: string;
}

/**
 * The `/` token the caret sits in, whose `/` starts the message or follows a space or a line
 * break; null for none. A `/` inside a word (a path, a date) belongs to that word and opens
 * nothing. The token runs to the next space, so a pick made with the caret inside a name replaces
 * all of it.
 */
export function slashAtCaret(text: string, caret: number): SlashToken | null {
  const offset = text.slice(0, caret).search(/\S*$/u);
  if (!text.startsWith("/", offset)) return null;
  const tokenEnd = text.slice(caret).search(/\s/u);
  return {
    offset,
    end: tokenEnd === -1 ? text.length : caret + tokenEnd,
    query: text.slice(offset + 1, caret),
  };
}

/** One row of the list: the command as it reads, what it does, and whether only the session's
 *  own terminal runs it. */
export interface CommandRow {
  readonly name: string;
  readonly label: string;
  readonly description: string | undefined;
  readonly terminalOnly: boolean;
}

/**
 * The commands that match what was typed after the slash, at most `SHOWN_COMMANDS`: every one the
 * session runs before the ones only its terminal runs (listed so the person learns why they do
 * nothing here), and within each, names that start with what was typed before names that merely
 * hold it, otherwise in the session's order. A name listed twice shows once.
 */
export function matchingCommands(
  commands: readonly AgentStreamCommand[],
  query: string
): CommandRow[] {
  const typed = query.toLowerCase();
  const seen = new Set<string>();
  const ranked: { command: AgentStreamCommand; rank: number }[] = [];
  for (const command of commands) {
    if (seen.has(command.name)) continue;
    seen.add(command.name);
    const name = command.name.toLowerCase();
    if (!name.includes(typed)) continue;
    const rank = (command.terminalOnly === true ? 2 : 0) + (name.startsWith(typed) ? 0 : 1);
    ranked.push({ command, rank });
  }
  return ranked
    .sort((left, right) => left.rank - right.rank)
    .slice(0, SHOWN_COMMANDS)
    .map(({ command }) => ({
      name: command.name,
      label: `/${command.name}`,
      description: command.description,
      terminalOnly: command.terminalOnly === true,
    }));
}

/**
 * The message once `name` is picked for `token`, and where the caret goes. At the start of the
 * message the pick is a command line the session runs, `/skill:asd-ste100`; inside a sentence it
 * names the skill to the session, so it is the bare name, `asd-ste100`. A space follows it unless
 * one already does.
 */
export function pickCommand(
  text: string,
  token: SlashToken,
  name: string
): { text: string; caret: number } {
  const written = token.offset === 0 ? `/${name}` : name.replace(SKILL_PREFIX, "");
  const rest = text.slice(token.end);
  const spaced = /^\s/u.test(rest) ? written : `${written} `;
  return {
    text: `${text.slice(0, token.offset)}${spaced}${rest}`,
    caret: token.offset + spaced.length,
  };
}

/**
 * The `/` list of the composer: the session's commands for the token the caret sits in, while
 * `commands` is a list. The arrows move the highlight, Enter or Tab picks it, and Escape closes
 * the list until the token changes.
 */
export function useSlashCommands({
  text,
  caret,
  commands,
}: {
  text: string;
  caret: number;
  commands: readonly AgentStreamCommand[] | undefined;
}): {
  rows: CommandRow[];
  open: boolean;
  active: number;
  highlight: (index: number) => void;
  /** Handles `key` for the open list, or gives back false for the box to handle it. */
  press: (key: string) => { text: string; caret: number } | boolean;
  pick: (index: number) => { text: string; caret: number } | undefined;
} {
  const token = slashAtCaret(text, caret);
  const rows =
    token === null || commands === undefined ? [] : matchingCommands(commands, token.query);
  const at = token === null ? "" : `${token.offset}:${token.query}`;
  const [state, setState] = useState({ at: "", active: 0, dismissed: "" });
  const active = state.at === at ? Math.min(state.active, Math.max(rows.length - 1, 0)) : 0;
  const open = rows.length > 0 && state.dismissed !== at;
  const pick = (index: number) => {
    const row = rows[index];
    if (token === null || row === undefined) return undefined;
    return pickCommand(text, token, row.name);
  };
  return {
    rows,
    open,
    active,
    highlight: (index) => setState({ at, active: index, dismissed: "" }),
    press: (key) => {
      if (!open) return false;
      if (key === "ArrowDown" || key === "ArrowUp") {
        const step = key === "ArrowDown" ? 1 : -1;
        setState({ at, active: (active + step + rows.length) % rows.length, dismissed: "" });
        return true;
      }
      if (key === "Escape") {
        setState({ at, active, dismissed: at });
        return true;
      }
      if (key === "Enter" || key === "Tab") return pick(active) ?? true;
      return false;
    },
    pick,
  };
}
