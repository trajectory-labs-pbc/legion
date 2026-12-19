const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const UNITS: readonly (readonly [ms: number, short: string, word: string])[] = [
  [365 * DAY, "y", "year"],
  [30 * DAY, "mo", "month"],
  [7 * DAY, "w", "week"],
  [DAY, "d", "day"],
  [HOUR, "h", "hour"],
  [MINUTE, "m", "minute"],
];

export const NO_INSTANT = "—";

export const isInstant = (at: Date): boolean => !Number.isNaN(at.getTime());

function age(at: Date, now: Date): { count: number; short: string; word: string } | undefined {
  const distance = Math.abs(now.getTime() - at.getTime());
  for (const [ms, short, word] of UNITS) {
    if (distance >= ms) return { count: Math.floor(distance / ms), short, word };
  }
  return undefined;
}

export function formatAge(at: Date, now: Date): string {
  if (!isInstant(at) || !isInstant(now)) return NO_INSTANT;
  const found = age(at, now);
  return found === undefined ? "now" : `${found.count}${found.short}`;
}

export function formatAgeWords(at: Date, now: Date): string {
  if (!isInstant(at) || !isInstant(now)) return NO_INSTANT;
  const found = age(at, now);
  if (found === undefined) return "now";
  return `${found.count} ${found.word}${found.count === 1 ? "" : "s"} ago`;
}

const instantFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatInstant(at: Date): string {
  return isInstant(at) ? instantFormat.format(at) : NO_INSTANT;
}
