import { describe, expect, test } from "bun:test";

import type { CheckResult } from "@/upstream/contract";
import { checkOf } from "./progress";

const check = { block_id: "c1", text: "One charge", when: "A charge is retried" };
const yes = { answer: "yes" } as const;
const no = { answer: "no" } as const;

const result = (
  verdict: "pass" | "fail",
  day: number,
  answer: "at_basis" | "other_commit" | "unknown"
) =>
  ({
    commit_stands: { answer },
    created_at: `2026-12-0${day}T00:00:00Z`,
    verdict,
  }) as CheckResult;

const stands = (...reads: Parameters<typeof checkOf>) => {
  const { note, state } = checkOf(...reads);
  return { note, state };
};

describe("checkOf", () => {
  test("a check that failed after it passed at the same commit has failed", () => {
    // The server's answer counts the older pass, and the read may send the results in any order.
    const results = [result("pass", 1, "at_basis"), result("fail", 2, "at_basis")];
    expect(stands({ ...check, pass_stands: yes, results })).toEqual({
      note: undefined,
      state: "failed",
    });
  });

  test("a result on another commit says so and is not a failure of this one", () => {
    const results = [result("fail", 1, "other_commit")];
    expect(stands({ ...check, pass_stands: no, results })).toEqual({
      note: "Failed on another commit",
      state: "waiting",
    });
  });

  test("a pass recorded before the check's words changed says so", () => {
    const results = [{ ...result("pass", 1, "at_basis"), check_words_moved: true }];
    expect(stands({ ...check, pass_stands: no, results })).toEqual({
      note: "Passed before the check changed",
      state: "waiting",
    });
  });

  test("a server that does not say whether a pass stands is not a failed read", () => {
    const results = [result("pass", 1, "unknown")];
    expect(stands({ ...check, results })).toEqual({
      note: "Could not read whether it passes",
      state: "waiting",
    });
  });

  test("a check with no result has nothing to say", () => {
    expect(stands({ ...check, pass_stands: no, results: [] })).toEqual({
      note: undefined,
      state: "waiting",
    });
  });
});
