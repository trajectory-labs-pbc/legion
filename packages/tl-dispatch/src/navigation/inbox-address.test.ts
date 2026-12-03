import { describe, expect, test } from "bun:test";

import { inboxAddress, inboxHref } from "./routes";

describe("the Inbox's address", () => {
  test("with no ?group= is the Needs you grouping, and ?group=priority is upstream's Priority", () => {
    expect(inboxAddress("").group).toBe("needs-you");
    expect(inboxAddress("?group=priority").group).toBe("priority");
    expect(inboxAddress("?group=urgency").group).toBe("urgency");
    expect(inboxAddress("?group=not-a-grouping").group).toBe("needs-you");
  });

  test("keeps upstream's reading of every other key", () => {
    expect(inboxAddress("?q=release&sort=urgency&section=needs-you")).toMatchObject({
      q: "release",
      sort: "urgency",
      section: "needs-you",
    });
  });

  test("is written so it reads back the same, Priority and Needs you included", () => {
    for (const search of [
      "",
      "?group=priority",
      "?q=release&group=priority",
      "?group=urgency",
      "?q=a+b&assignee=everyone&priority=P1,P2&agent=bot",
    ]) {
      const address = inboxAddress(search);
      const href = inboxHref(address);
      expect(inboxAddress(href.slice(1))).toEqual(address);
    }
    expect(inboxHref(inboxAddress(""))).toBe("/");
    expect(inboxHref(inboxAddress("?group=priority"))).toBe("/?group=priority");
  });
});
