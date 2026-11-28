import { describe, expect, test } from "bun:test";

import { useListFolds } from "./list-folds";

const KEY = "tl-dispatch.list-folds";
const stored = () => JSON.parse(window.localStorage.getItem(KEY) ?? "null");
const toggle = (list: string, group: string) => useListFolds.getState().toggleFold(list, group);

describe("list folds", () => {
  test("a fold is kept per list, under the fork's prefix, and opening the group forgets it", () => {
    toggle("agents.state", "idle");
    toggle("project-issues.status", "idle");
    toggle("agents.state", "quiet");
    toggle("agents.state", "idle");
    expect(stored()).toEqual({
      state: {
        folded: { "agents.state": { quiet: true }, "project-issues.status": { idle: true } },
      },
      version: 1,
    });
  });
});
