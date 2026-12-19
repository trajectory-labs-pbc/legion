import { afterEach, describe, expect, test } from "bun:test";
import { act, screen } from "@testing-library/react";

import { useFlags } from "@/stores/flags";
import { renderApp } from "../../../tests/app";
import { INBOX_READS, inboxReads } from "../../../tests/inbox";
import { answerReads } from "../../../tests/network";
import { setWidth } from "../../../tests/viewport";
import { signedInClient } from "../../../tests/writes";
import { InboxPage } from "./page";

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
});

describe("the Inbox page", () => {
  test("draws upstream's Inbox until the New Inbox flag is on, then the new one at once", async () => {
    answerReads(INBOX_READS, inboxReads());
    mounted.push(renderApp(<InboxPage />, { client: signedInClient() }));
    expect(document.querySelector("[data-upstream-view]")).not.toBeNull();
    expect(screen.queryByRole("navigation", { name: "Inbox views" })).toBeNull();
    act(() => useFlags.getState().turn("new-inbox", true));
    // Each read of the new list has landed once it says what an empty list says.
    expect(await screen.findByText("Nothing needs you")).toBeDefined();
    expect(screen.getByRole("navigation", { name: "Inbox views" })).toBeDefined();
    // Upstream's Inbox is gone; its credential requests above the list have nothing to draw.
    const marks = [...document.querySelectorAll("[data-upstream-view]")];
    expect(marks.map((mark) => mark.childElementCount)).toEqual([0]);
  });

  test("INB-391 with the New Inbox flag off, a phone draws no page heading over upstream's own bar", async () => {
    setWidth(390);
    answerReads(INBOX_READS, inboxReads());
    mounted.push(renderApp(<InboxPage />, { client: signedInClient() }));
    // Upstream's bar names the page once the Inbox's reads land, and it is the one heading.
    const bar = await screen.findByRole("heading", { name: /^Inbox/ });
    expect(bar.closest("[data-upstream-view]")).not.toBeNull();
    // The page's inset for the bar keys on this attribute (page.tsx), so a sync that drops it fails.
    expect(bar.closest("section [data-inbox-phone-bar]")).not.toBeNull();
    expect(screen.getAllByRole("heading", { name: /^Inbox/ })).toHaveLength(1);
  });

  test("with the New Inbox flag off, a wide page has one Inbox heading, upstream's own", async () => {
    setWidth(1440);
    answerReads(INBOX_READS, inboxReads());
    mounted.push(renderApp(<InboxPage />, { client: signedInClient() }));
    const heading = await screen.findByRole("heading", { level: 1, name: "Inbox" });
    expect(heading.closest("[data-upstream-view]")).not.toBeNull();
    expect(screen.getAllByRole("heading", { level: 1, name: "Inbox" })).toHaveLength(1);
  });
});
