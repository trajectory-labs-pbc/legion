import { expect, test } from "bun:test";

import { sourceFiles } from "./source";

// The Inbox count's reads follow upstream's Inbox number: tests/map/copies.json pins
// `useInboxCount` and `useCredentialRequests`, so a change to either fails there.

const scripts = sourceFiles().filter((file) => /\.[cm]?[jt]sx?$/.test(file.path));
const naming = (pattern: RegExp) =>
  scripts.filter((file) => pattern.test(file.text)).map((file) => file.path);

test("no script names the warning colour: the mark is the only way to draw it", () => {
  expect(naming(/\bwarning\b/i)).toEqual([]);
});
