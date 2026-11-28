import { afterEach, describe, expect, test } from "bun:test";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http } from "msw";

import type { InboxRow } from "@/upstream/contract";
import { KeymapProvider } from "@/upstream/shell";
import { renderApp } from "../../../tests/app";
import { INBOX_ASKS, INBOX_READS, inboxReads } from "../../../tests/inbox";
import { answerReads, waitFor } from "../../../tests/network";
import { answerRequests } from "../../../tests/upstream";
import { setWidth } from "../../../tests/viewport";
import { signedInClient } from "../../../tests/writes";
import { InboxPage } from "./page";

const ASKS: InboxRow[] = [
  { ...INBOX_ASKS.withOptions, urgency: "high" },
  { ...INBOX_ASKS.noOptions, urgency: "high" },
];

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
});

async function draw(path = "/") {
  answerReads(INBOX_READS, inboxReads({ inbox: () => ASKS, replies: () => [] }));
  const client = signedInClient();
  // The shell's key listener, which the app mounts around every page.
  mounted.push(
    renderApp(
      <KeymapProvider>
        <InboxPage />
      </KeymapProvider>,
      { path, client }
    )
  );
  await screen.findByRole("button", { name: /Which release path\?/ });
  await waitFor(() => client.isFetching() === 0);
}

const pane = () => screen.queryByRole("region", { name: "Reading pane" });
const openRow = () => document.querySelector<HTMLElement>('[data-slot="list-row"][aria-current]');

describe("the Inbox's reading pane", () => {
  test("a click on a row opens its ask beside the list, with its options and one primary", async () => {
    setWidth(1440);
    await draw();
    const row = screen.getByText("Which release path?").closest("button");
    if (row === null) throw new Error("the row draws no button");
    await userEvent.click(row);
    const shown = pane();
    if (shown === null) throw new Error("no reading pane");
    expect(within(shown).getByRole("heading", { name: "Release train" })).toBeDefined();
    expect(within(shown).getByRole("radio", { name: /Ship/ })).toBeDefined();
    const send = within(shown).getByRole("button", { name: "Send answer" });
    expect(send.hasAttribute("disabled")).toBe(true);
    await userEvent.click(within(shown).getByRole("radio", { name: /Hold/ }));
    expect(send.hasAttribute("disabled")).toBe(false);
    expect(openRow()?.textContent).toContain("Which release path?");
  });

  test("j moves the open row and the pane follows; Escape closes it", async () => {
    await draw(`/?item=${ASKS[0]?.id}`);
    expect(pane()).not.toBeNull();
    await userEvent.keyboard("j");
    expect(openRow()?.textContent).toContain("What should the release note say?");
    expect(within(pane() ?? document.body).queryByRole("radio")).toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(pane()).toBeNull();
  });

  test("a question typed with no option picked is not sent as the answer", async () => {
    const answered: string[] = [];
    answerRequests(
      http.post("/api/v1/asks/:id/answer", ({ request }) => {
        answered.push(request.url);
        return new Promise<Response>(() => {});
      })
    );
    await draw(`/?item=${ASKS[0]?.id}`);
    const shown = pane();
    if (shown === null) throw new Error("no reading pane");
    await userEvent.type(within(shown).getByRole("textbox", { name: "Note" }), "Should we wait?");
    await userEvent.click(within(shown).getByRole("button", { name: "Send answer" }));
    expect(answered).toEqual([]);
    expect(within(shown).getByRole("button", { name: "Ask back" })).toBeDefined();
    expect(within(shown).getByRole("button", { name: "Send as answer" })).toBeDefined();
    expect(within(shown).queryByRole("button", { name: "Send answer" })).toBeNull();
  });
});
