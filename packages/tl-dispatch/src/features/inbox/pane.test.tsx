import { afterEach, describe, expect, test } from "bun:test";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http } from "msw";

import type { InboxRow, MyReplyRow } from "@/upstream/contract";
import { KeymapProvider } from "@/upstream/shell";
import { renderApp } from "../../../tests/app";
import { INBOX_ASKS, INBOX_READS, inboxReads } from "../../../tests/inbox";
import { answerReads, waitFor } from "../../../tests/network";
import { answerPickerReads, plannerMention } from "../../../tests/planner-agent";
import { answerRequests, replyRow } from "../../../tests/upstream";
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

/** A thread with no issue: on a document, sent to an agent, or on nothing at all. */
function looseThread(id: string, subject: string, owner: Partial<MyReplyRow>): MyReplyRow {
  const { issue: _issue, ...thread } = replyRow(id, { subject });
  return { ...thread, ...owner };
}

const THREADS: MyReplyRow[] = [
  looseThread("0b7d5a52-6f10-4c39-9d7e-3a2f1c0000d1", "Notes thread", {
    document: { name: "Design notes", project: "CORE", slug: "notes" },
  }),
  looseThread("0b7d5a52-6f10-4c39-9d7e-3a2f1c0000d2", "Planner thread", {
    kind: "agent",
    session: { id: "s1", name: "Planner" },
    unread_reply_ids: ["0b7d5a52-6f10-4c39-9d7e-3a2f1c0000d2-reply"],
  }),
  looseThread("0b7d5a52-6f10-4c39-9d7e-3a2f1c0000d3", "Loose thread", {}),
];

async function draw(path = "/", replies: MyReplyRow[] = []) {
  answerReads(INBOX_READS, inboxReads({ inbox: () => ASKS, replies: () => replies }));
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

  test("on a phone the pane is a sheet as wide as the screen, its bar on one line", async () => {
    setWidth(390);
    await draw(`/?item=${ASKS[0]?.id}`);
    const shown = pane();
    if (shown === null) throw new Error("no reading pane");
    expect(shown.className.split(" ")).toEqual(expect.arrayContaining(["min-w-0", "flex-1"]));
    expect(shown.parentElement?.className.split(" ")).toEqual(
      expect.arrayContaining(["max-w-full", "max-md:w-full"])
    );
    const context = shown.querySelector<HTMLElement>('[data-slot="pane-context"]');
    const [owner, kind] = [...(context?.children ?? [])];
    expect(owner?.className.split(" ")).toEqual(expect.arrayContaining(["min-w-0", "truncate"]));
    expect(kind?.className.split(" ")).toContain("shrink-0");
    expect(kind?.textContent).toBe(" · Question");
  });

  test("the answer box is the chat's message box, Send answer a disc inside it, and no foot", async () => {
    setWidth(1440);
    await draw(`/?item=${ASKS[0]?.id}`);
    const shown = pane();
    if (shown === null) throw new Error("no reading pane");
    const box = within(shown).getByRole("combobox", { name: "Note" });
    const group = box.closest<HTMLElement>('[data-slot="input-group"]');
    expect(group?.className.split(" ")).toEqual(
      expect.arrayContaining(["rounded-xl", "border-border", "bg-muted"])
    );
    expect(box.className.split(" ")).toContain("resize-none");
    const send = within(shown).getByRole("button", { name: "Send answer" });
    expect(group?.contains(send)).toBe(true);
    expect(send.textContent).toBe("");
    expect(send.querySelector("svg.lucide-arrow-up")).not.toBeNull();
    expect(send.className.split(" ")).toEqual(
      expect.arrayContaining(["size-7", "rounded-full", "disabled:bg-avatar"])
    );
    expect(shown.querySelector('[data-slot="pane-foot"]')).toBeNull();
  });

  test("from 1024 px the Inbox is a split view: the list keeps its width, an empty state stands where the pane opens", async () => {
    setWidth(1440);
    await draw();
    const list = () => document.querySelector<HTMLElement>('[data-slot="inbox-list"]');
    const before = list()?.className;
    expect(before?.split(" ")).toEqual(expect.arrayContaining(["lg:w-2/5", "lg:flex-none"]));
    const empty = document.querySelector<HTMLElement>('[data-slot="inbox-no-item"]');
    expect(empty?.className.split(" ")).toEqual(expect.arrayContaining(["hidden", "lg:flex"]));
    expect(within(empty ?? document.body).getByText("No item open")).toBeDefined();
    const row = screen.getByText("Which release path?").closest("button");
    if (row === null) throw new Error("the row draws no button");
    await userEvent.click(row);
    expect(pane()).not.toBeNull();
    expect(document.querySelector('[data-slot="inbox-no-item"]')).toBeNull();
    expect(list()?.className).toBe(before);
    const place = document.querySelector<HTMLElement>('[data-slot="inbox-pane-place"]');
    expect(place?.className.split(" ")).toEqual(expect.arrayContaining(["lg:static", "lg:flex-1"]));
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

  test("a thread's foot opens what it belongs to, and a thread on nothing has no foot", async () => {
    setWidth(1440);
    await draw("/", THREADS);
    const footOf = async (subject: string) => {
      const row = (await screen.findByText(subject)).closest("button");
      if (row === null) throw new Error(`no row for ${subject}`);
      await userEvent.click(row);
      const shown = pane();
      if (shown === null) throw new Error("no reading pane");
      return within(shown)
        .queryAllByRole("button")
        .map((button) => {
          // Its key sits inside it after the label, muted, as on every pane's foot.
          const key = button.querySelector("[data-slot=button-key]")?.textContent;
          const label = button.cloneNode(true) as HTMLElement;
          label.querySelector("[data-slot=button-key]")?.remove();
          return key === undefined ? (label.textContent ?? "") : `${label.textContent} [${key}]`;
        })
        .filter((name) => name.startsWith("Open"));
    };
    expect(await footOf("Notes thread")).toEqual(["Open document [O]"]);
    expect(await footOf("Planner thread")).toEqual(["Open conversation [O]"]);
    expect(await footOf("Loose thread")).toEqual([]);
  });

  test("the answer's note picks a reference as the composer's box does, and the answer sends its Markdown", async () => {
    const sent: { text?: string }[] = [];
    answerRequests(
      http.post("/api/v1/asks/:id/answer", async ({ request }) => {
        sent.push((await request.json()) as { text?: string });
        return new Promise<Response>(() => {});
      })
    );
    answerPickerReads();
    setWidth(1440);
    await draw(`/?item=${ASKS[1]?.id}`);
    const shown = pane();
    if (shown === null) throw new Error("no reading pane");
    const note = within(shown).getByRole("combobox", { name: "Note" });
    await userEvent.type(note, "Ask @Pl");
    const list = await within(shown).findByRole("listbox", { name: "References" });
    await within(list).findByRole("option", { name: /Planner/ });
    await userEvent.keyboard("{Enter}");
    expect((note as HTMLTextAreaElement).value).toBe("Ask @Planner ");
    await userEvent.click(within(shown).getByRole("button", { name: "Send answer" }));
    await waitFor(() => sent.length === 1);
    expect(sent[0]?.text).toMatch(plannerMention("Ask "));
  });

  test("an unsent answer is upstream's draft: drawn again, the pane shows it in the box", async () => {
    setWidth(1440);
    await draw(`/?item=${ASKS[1]?.id}`);
    const first = pane();
    if (first === null) throw new Error("no reading pane");
    await userEvent.type(within(first).getByRole("combobox", { name: "Note" }), "Not yet");
    for (const view of mounted.splice(0)) view.unmount();
    await draw(`/?item=${ASKS[1]?.id}`);
    const again = pane();
    if (again === null) throw new Error("no reading pane");
    const note = within(again).getByRole("combobox", { name: "Note" }) as HTMLTextAreaElement;
    expect(note.value).toBe("Not yet");
    await userEvent.clear(note);
  });

  test("typing on after a question was held asks again what the note is", async () => {
    answerRequests(http.post("/api/v1/asks/:id/answer", () => new Promise<Response>(() => {})));
    await draw(`/?item=${ASKS[0]?.id}`);
    const shown = pane();
    if (shown === null) throw new Error("no reading pane");
    const note = within(shown).getByRole("combobox", { name: "Note" });
    await userEvent.type(note, "Should we wait?");
    await userEvent.click(within(shown).getByRole("button", { name: "Send answer" }));
    expect(within(shown).getByRole("button", { name: "Ask back" })).toBeDefined();
    await userEvent.type(note, " No.");
    expect(within(shown).queryByRole("button", { name: "Ask back" })).toBeNull();
    expect(within(shown).getByRole("button", { name: "Send answer" })).toBeDefined();
    await userEvent.clear(note);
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
    await userEvent.type(within(shown).getByRole("combobox", { name: "Note" }), "Should we wait?");
    await userEvent.click(within(shown).getByRole("button", { name: "Send answer" }));
    expect(answered).toEqual([]);
    const group = within(shown)
      .getByRole("combobox", { name: "Note" })
      .closest<HTMLElement>('[data-slot="input-group"]');
    expect(group?.contains(within(shown).getByRole("button", { name: "Ask back" }))).toBe(true);
    expect(group?.contains(within(shown).getByRole("button", { name: "Send as answer" }))).toBe(
      true
    );
    expect(within(shown).queryByRole("button", { name: "Send answer" })).toBeNull();
  });
});
