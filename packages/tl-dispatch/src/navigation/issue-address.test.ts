import { describe, expect, test } from "bun:test";

import { parseIssuePath } from "@/upstream/routes";
import { ISSUE_VIEWS, issuePlace, issueViewHref } from "./issue-address";

const placeOf = (path: string, opensSpec = false) => {
  const route = parseIssuePath(path);
  if (route === undefined) throw new Error(`${path} names no issue`);
  return issuePlace(route, opensSpec);
};

describe("issuePlace", () => {
  test.each([
    ["/issues/PAY-1", { view: "overview" }],
    ["/issues/PAY-1/dashboard", { view: "overview" }],
    ["/issues/PAY-1/spec", { section: "spec", view: "overview" }],
    ["/issues/PAY-1/children", { section: "sub-issues", view: "overview" }],
    ["/issues/PAY-1/decisions", { section: "decisions", view: "overview" }],
    ["/issues/PAY-1/collaborators", { section: "people", view: "overview" }],
    ["/issues/PAY-1/steps", { view: "progress" }],
    ["/issues/PAY-1/plan", { section: "plan", view: "progress" }],
    ["/issues/PAY-1/verification", { section: "checks", view: "progress" }],
    ["/issues/PAY-1/conversation", { view: "discussion" }],
    ["/issues/PAY-1/activity", { section: "history", view: "discussion" }],
    ["/issues/PAY-1/comments/c1", { view: "discussion" }],
    ["/issues/PAY-1/asks/a1", { view: "discussion" }],
    ["/issues/PAY-1/messages/m1", { view: "discussion" }],
    ["/issues/PAY-1/handoffs/h1", { view: "discussion" }],
    ["/issues/PAY-1/artifacts", { view: "files" }],
    ["/issues/PAY-1/artifacts/notes-md", { view: "files" }],
  ])("opens upstream's %s where its content went", (path, place) => {
    expect(placeOf(path)).toEqual(place as ReturnType<typeof placeOf>);
  });

  test("opens the spec at the spec's own document address", () => {
    expect(placeOf("/issues/PAY-1/artifacts/spec", true)).toEqual({
      section: "spec",
      view: "overview",
    });
  });

  test("each view's own address opens that view", () => {
    expect(ISSUE_VIEWS.map((view) => placeOf(issueViewHref("PAY-1", view)).view)).toEqual([
      ...ISSUE_VIEWS,
    ]);
  });
});
