import { describe, expect, test } from "bun:test";

import { parseIssuePath } from "@/upstream/routes";
import { ISSUE_VIEWS, issuePlace, issueViewHref, itemBesideDocument } from "./issue-address";

const placeOf = (path: string, role?: Parameters<typeof issuePlace>[1]) => {
  const route = parseIssuePath(path);
  if (route === undefined || route.kind === "threads") throw new Error(`${path} draws no issue`);
  return issuePlace(route, role);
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

  test.each([
    ["spec", { section: "spec", view: "overview" }],
    ["plan", { section: "plan", view: "progress" }],
    ["verification", { section: "verification", view: "progress" }],
  ] as const)("opens the %s's own document address in its part", (role, place) => {
    expect(placeOf(`/issues/PAY-1/artifacts/${role}`, role)).toEqual(place);
  });

  test("each view's own address opens that view", () => {
    expect(ISSUE_VIEWS.map((view) => placeOf(issueViewHref("PAY-1", view)).view)).toEqual([
      ...ISSUE_VIEWS,
    ]);
  });
});

test.each([
  ["?comment=c1", { besideDocument: true, id: "c1" }],
  ["?v=2&ask=a1", { besideDocument: true, id: "a1" }],
  ["?v=2", undefined],
  ["?ask=a1&comment=c1", undefined],
])("itemBesideDocument reads %s", (search, item) => {
  expect(itemBesideDocument(search)).toEqual(item);
});
