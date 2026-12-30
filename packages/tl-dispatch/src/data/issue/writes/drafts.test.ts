import { describe, expect, test } from "bun:test";

import { titleWrite } from "./drafts";

type Saves = Parameters<typeof titleWrite>[0];

const retry = () => {};

/** A title that Dispatch did not save, as `change` has it otherwise. */
const failed = (change: { titleDirty?: boolean; titleRefusal?: string } = {}): Saves => ({
  drafts: {
    discardTitle: () => {},
    requestTitleSubmit: () => true,
    retry,
    title: "New title",
    titleDirty: change.titleDirty ?? true,
    titleError: null,
    writeTitle: () => {},
  },
  titleRefusal: change.titleRefusal ?? null,
  updateIssue: {
    error: new Error("HTTP 500"),
    isError: true,
    isPending: false,
    variables: { input: { title: "New title" }, issueKey: "ACME-1" },
  },
});

describe("titleWrite", () => {
  test("offers Retry for a title that was not saved", () => {
    expect(titleWrite(failed()).failure).toEqual({ retry, text: "Could not save the title." });
  });

  test("gives Dispatch's reason with no Retry where trying again cannot work", () => {
    const { failure } = titleWrite(failed({ titleRefusal: "The issue is closed." }));
    expect(failure).toEqual({ retry: undefined, text: "The issue is closed." });
  });

  test("says nothing once the title is put back", () => {
    expect(titleWrite(failed({ titleDirty: false })).failure).toBeUndefined();
  });

  test("says nothing of another field's failure", () => {
    const saves = failed();
    const input = { route: "role:planner" };
    const updateIssue = { ...saves.updateIssue, variables: { input, issueKey: "ACME-1" } };
    expect(titleWrite({ ...saves, updateIssue }).failure).toBeUndefined();
  });
});
