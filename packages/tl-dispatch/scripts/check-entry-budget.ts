import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

/**
 * What the fork's entry may hold beyond upstream's own entry budget: its shell, commands and
 * theme, less the upstream modules it loads lazily. It measured 2,486,245 bytes against
 * upstream's 2,371,505, so 114,740, plus 1% of the entry for room. Raise it in the change that
 * needs it, saying why; a page belongs in its own lazy chunk.
 */
export const FORK_ENTRY_BYTES = 140_000;

/**
 * The entry chunk's limit in bytes: upstream's own entry budget, which each sync moves, plus the
 * fork's share. Read on call: the browser tests load this module under Node, for `entryChunk`.
 */
export function entryBudget(
  file = fileURLToPath(new URL("../../dispatch/web/route-budgets.json", import.meta.url))
): number {
  const { entry } = JSON.parse(readFileSync(file, "utf8")) as { entry?: unknown };
  if (typeof entry !== "number" || !Number.isSafeInteger(entry) || entry <= 0) {
    throw new Error(`${file} names no entry budget in whole bytes`);
  }
  return entry + FORK_ENTRY_BYTES;
}

/** The entry chunk, read as the server reads it: the first script of `/assets/index-*.js`. */
export function entryChunk(indexHtml: string): string {
  for (const match of indexHtml.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)) {
    const src = match[1] as string;
    if (/^\/assets\/index-[^/]+\.js$/.test(src)) return src;
  }
  throw new Error("the build's index.html names no /assets/index-*.js script");
}

/** The chunks the entry imports statically: the page preloads each beside it. */
function preloadedChunks(indexHtml: string): string[] {
  return [...indexHtml.matchAll(/<link\b[^>]*\brel="modulepreload"[^>]*>/g)].flatMap((link) => {
    const href = /\bhref="([^"]+)"/.exec(link[0])?.[1];
    return href === undefined ? [] : [href];
  });
}

export interface EntrySize {
  path: string;
  /** The entry chunk and the chunks preloaded with it, together. */
  bytes: number;
  /** For the log only: the budget holds `bytes`. */
  gzipBytes: number;
}

export function measureEntry(dist: string): EntrySize {
  const indexHtml = readFileSync(join(dist, "index.html"), "utf8");
  const path = entryChunk(indexHtml);
  const size = { path, bytes: 0, gzipBytes: 0 };
  // A chunk split out of the entry still loads before first paint, so it counts.
  for (const chunk of [path, ...preloadedChunks(indexHtml)]) {
    const file = join(dist, chunk);
    size.bytes += statSync(file).size;
    size.gzipBytes += gzipSync(readFileSync(file)).length;
  }
  return size;
}

if (import.meta.main) {
  const dist = join(import.meta.dir, "..", "dist");
  const entry = measureEntry(dist);
  const budget = entryBudget();
  const line = `${entry.path}: ${entry.bytes} bytes (${entry.gzipBytes} gzip); budget ${budget}`;
  if (entry.bytes > budget) {
    console.error(`over budget: ${line}`);
    process.exit(1);
  }
  console.log(line);
}
