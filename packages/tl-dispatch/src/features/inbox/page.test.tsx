import { afterEach, describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";

import { renderApp } from "../../../tests/app";
import { INBOX_READS, inboxReads } from "../../../tests/inbox";
import { answerReads } from "../../../tests/network";
import { signedInClient } from "../../../tests/writes";
import { InboxPage } from "./page";

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
});

describe("the Inbox page", () => {
  test("draws the fork's Inbox, with no upstream Inbox under it", async () => {
    answerReads(INBOX_READS, inboxReads());
    mounted.push(renderApp(<InboxPage />, { client: signedInClient() }));
    // Each read of the list has landed once it says what an empty list says.
    expect(await screen.findByText("Nothing needs you")).toBeDefined();
    expect(screen.getByRole("navigation", { name: "Inbox views" })).toBeDefined();
    // Only Blocked on you is upstream's, and it has nothing to draw here.
    const marks = [...document.querySelectorAll("[data-upstream-view]")];
    expect(marks.map((mark) => mark.childElementCount)).toEqual([0]);
  });
});
