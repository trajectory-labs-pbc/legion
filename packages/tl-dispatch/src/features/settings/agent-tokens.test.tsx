// Upstream's tests of Settings' Agent tokens, against the rebuilt section. Changed from upstream:
// Revoke and the lost mint's replacement ask in a dialog rather than the browser's confirm, the
// scope boxes are the fork's checkboxes, and a lost mint's note is a plain status alert.
import { afterEach, expect, jest, type Mock, spyOn, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type {
  AgentToken,
  CreatedAgentToken,
  DispatchScope,
  DispatchTokenScope,
} from "@/data/agent-tokens";
import { ApiError, api, NetworkError } from "@/upstream/api";
import { SendStoppedError, stoppedWriteNote } from "@/upstream/writes";
import {
  keyedAttempt,
  realClock,
  settle,
  stopTheLateWrite,
  userOnFakeClock,
} from "../../../tests/upstream";
import { setWidth } from "../../../tests/viewport";
import { AgentTokensSection } from "./agent-tokens";

const token: AgentToken = {
  created_at: "2026-09-12T00:00:00Z",
  id: "11111111-1111-1111-1111-111111111111",
  last_used_at: null,
  name: "architect",
  prefix: "AbCdEf12",
  revoked_at: null,
  scopes: ["person", "approve"],
};

const plaintext = "dsp_abcdefghijklmnopqrstuvwxyz0123456789-ABCDEFG";

/** Every spy and client a test made, put back when it ends. */
const restores: (() => void)[] = [];

afterEach(() => {
  cleanup();
  for (const restore of restores.splice(0).reverse()) restore();
});

/** The section over `listAgentTokens` as given, in a client the test can reach. */
function renderSection(
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
) {
  restores.push(() => queryClient.clear());
  render(
    <QueryClientProvider client={queryClient}>
      <AgentTokensSection />
    </QueryClientProvider>
  );
  return queryClient;
}

function spy<T extends { mockRestore(): void }>(made: T): T {
  restores.push(() => made.mockRestore());
  return made;
}

/** The box labelled `label` for `subject`. */
function box(label: string, subject: string): HTMLElement {
  return screen.getByRole("checkbox", { name: `${label} (${subject})` });
}

const isOn = (label: string, subject: string) =>
  box(label, subject).getAttribute("aria-checked") === "true";

/** Opens the token named `name`'s details, where its scopes' boxes are. */
async function openToken(user: UserEvent, name: string): Promise<HTMLElement> {
  await user.click(await screen.findByRole("button", { name }));
  return screen.findByRole("dialog", { name });
}

/** Answers the question a press opened, named `title`, with the button named `answer`. */
async function answer(user: UserEvent, title: string, answerName: string) {
  const question = await screen.findByRole("alertdialog", { name: title });
  await user.click(within(question).getByRole("button", { name: answerName }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
}

test("Settings exposes a new personal token once, copies it, and revokes an existing token", async () => {
  const user = userEvent.setup();
  spy(spyOn(api, "listAgentTokens").mockResolvedValue([token]));
  spy(
    spyOn(api, "createAgentToken").mockResolvedValue({
      ...token,
      id: "22222222-2222-2222-2222-222222222222",
      name: "reviewer",
      token: plaintext,
    })
  );
  const revokeAgentToken = spy(spyOn(api, "revokeAgentToken").mockResolvedValue());
  const originalClipboard = navigator.clipboard;
  const writeText = spyOn({ writeText: async () => undefined }, "writeText");
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  restores.push(() =>
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: originalClipboard })
  );
  renderSection();

  expect(await screen.findByRole("cell", { name: "dsp_AbCdEf12…" })).toBeDefined();
  expect(screen.getByText("Never used")).toBeDefined();

  await user.click(screen.getByLabelText("Token label"));
  await user.paste("reviewer");
  await user.click(screen.getByRole("button", { name: "New token" }));

  const origin = window.location.origin;
  const config = JSON.stringify(
    { dispatch: { enabled: true, serverUrl: origin, token: plaintext } },
    null,
    2
  );
  expect(await screen.findByText(plaintext)).toBeDefined();
  // The mint's answer lists the new token at once, with no read of the list.
  expect(screen.getByRole("cell", { name: "reviewer" })).toBeDefined();
  const snippets = Array.from(document.querySelectorAll("pre code"));
  const configSnippet = snippets.find((snippet) => snippet.textContent?.includes('"dispatch"'));
  expect(configSnippet?.textContent).toBe(config);
  const paragraphs = Array.from(document.querySelectorAll("p"), (p) => p.textContent);
  expect(paragraphs).toContain("Put this in ~/.config/legion/envoy.json:");
  expect(paragraphs).toContain(
    "If the file exists, replace its dispatch section with this one and keep the rest. A session under a named omp profile, or with CLAUDE_CONFIG_DIR set, reads the envoy.json in that directory instead; any other session reads the file ENVOY_CONFIG_FILE names when it is set."
  );
  const envSnippet = snippets.find((snippet) => snippet.textContent?.includes("DISPATCH_URL="));
  expect(envSnippet?.textContent).toBe(`DISPATCH_URL=${origin}\nDISPATCH_TOKEN=${plaintext}`);

  await user.click(screen.getByRole("button", { name: "Copy token" }));
  await waitFor(() => expect(writeText).toHaveBeenCalledWith(plaintext));

  // Revoke asks first; Cancel revokes nothing.
  await user.click(screen.getByRole("button", { name: "Revoke architect" }));
  await answer(user, "Revoke architect?", "Cancel");
  expect(revokeAgentToken).not.toHaveBeenCalled();

  await user.click(screen.getByRole("button", { name: "Revoke architect" }));
  await answer(user, "Revoke architect?", "Revoke");
  await waitFor(() => expect(revokeAgentToken).toHaveBeenCalledWith(token.id, keyedAttempt));
  await waitFor(() => expect(screen.getByText("Revoked")).toBeDefined());
  expect(screen.queryByRole("button", { name: "Revoke architect" })).not.toBeInTheDocument();
});

test("Settings copies a new token through the legacy clipboard fallback", async () => {
  const user = userEvent.setup();
  spy(spyOn(api, "listAgentTokens").mockResolvedValue([]));
  spy(
    spyOn(api, "createAgentToken").mockResolvedValue({
      ...token,
      id: "22222222-2222-2222-2222-222222222222",
      name: "reviewer",
      token: plaintext,
    })
  );
  const originalClipboard = navigator.clipboard;
  const originalExecCommand = document.execCommand;
  const execCommand = spyOn({ execCommand: (_command: string) => true }, "execCommand");
  Object.defineProperty(document, "execCommand", { configurable: true, value: execCommand });
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
  restores.push(() => {
    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: originalExecCommand,
    });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: originalClipboard });
  });
  renderSection();

  await user.click(screen.getByLabelText("Token label"));
  await user.paste("reviewer");
  await user.click(screen.getByRole("button", { name: "New token" }));
  await screen.findByText(plaintext);

  await user.click(screen.getByRole("button", { name: "Copy token" }));
  expect(await screen.findByText("Copied", { exact: true })).toBeDefined();
});

// A token's two scopes are what it may do. The row shows the set the token holds and writes back
// the whole set, since the PATCH replaces it; each box carries the other where the server would
// refuse the pair. A writing token is offered no Read only box, and no PATCH sends `read`.
test("a token's details show the scopes it holds, and each change sends the whole set", async () => {
  const user = userEvent.setup();
  const personOnly: AgentToken = { ...token, scopes: ["person"] };
  spy(spyOn(api, "listAgentTokens").mockResolvedValue([personOnly]));
  const setAgentTokenScopes = spy(
    spyOn(api, "setAgentTokenScopes").mockImplementation(
      async (id: string, scopes: DispatchScope[]) => ({ ...personOnly, id, scopes })
    )
  );
  renderSection();

  await screen.findByRole("cell", { name: "dsp_AbCdEf12…" });
  // The row says what the token may do on one line; its boxes are in its details.
  expect(screen.getByRole("cell", { name: "Act as you" })).toBeDefined();
  expect(screen.queryByRole("checkbox", { name: "Act as you (architect)" })).toBeNull();
  await openToken(user, "architect");
  expect(isOn("Act as you", "architect")).toBe(true);
  expect(isOn("Approve and control credentials", "architect")).toBe(false);

  await user.click(box("Approve and control credentials", "architect"));
  await waitFor(() =>
    expect(setAgentTokenScopes).toHaveBeenCalledWith(
      personOnly.id,
      ["person", "approve"],
      keyedAttempt
    )
  );
  await waitFor(() => expect(isOn("Approve and control credentials", "architect")).toBe(true));
  expect(isOn("Act as you", "architect")).toBe(true);
  expect(screen.queryByRole("checkbox", { name: "Read only (architect)" })).toBeNull();

  await user.click(box("Act as you", "architect"));
  await waitFor(() =>
    expect(setAgentTokenScopes).toHaveBeenLastCalledWith(personOnly.id, [], keyedAttempt)
  );
  await waitFor(() => expect(isOn("Act as you", "architect")).toBe(false));
  expect(isOn("Approve and control credentials", "architect")).toBe(false);
  for (const call of setAgentTokenScopes.mock.calls) expect(call[1]).not.toContain("read");
});

test("the mint form starts with both scopes and sends the set the reader chose", async () => {
  const user = userEvent.setup();
  spy(spyOn(api, "listAgentTokens").mockResolvedValue([]));
  const createAgentToken = spy(
    spyOn(api, "createAgentToken").mockResolvedValue({
      ...token,
      id: "22222222-2222-2222-2222-222222222222",
      name: "reviewer",
      scopes: ["person"],
      token: plaintext,
    })
  );
  renderSection();

  expect(isOn("Act as you", "new token")).toBe(true);
  expect(isOn("Approve and control credentials", "new token")).toBe(true);

  await user.click(box("Approve and control credentials", "new token"));
  expect(isOn("Approve and control credentials", "new token")).toBe(false);
  expect(isOn("Act as you", "new token")).toBe(true);

  await user.click(screen.getByLabelText("Token label"));
  await user.paste("reviewer");
  await user.click(screen.getByRole("button", { name: "New token" }));
  await waitFor(() =>
    expect(createAgentToken).toHaveBeenCalledWith(
      { name: "reviewer", scopes: ["person"] },
      keyedAttempt
    )
  );
});

/** The label of each word's box on the mint form. */
const LABELS: Readonly<Record<DispatchTokenScope, string>> = {
  person: "Act as you",
  approve: "Approve and control credentials",
  read: "Read only",
};

/** Each word the mint form offers, by the label of its box, in the form's order. */
const MINT_BOXES: readonly (readonly [DispatchTokenScope, string])[] = (
  ["person", "approve", "read"] as const
).map((scope) => [scope, LABELS[scope]] as const);

/** The set the mint form's boxes hold now, in the form's order. */
function formHolds(): DispatchTokenScope[] {
  return MINT_BOXES.filter(([, label]) => isOn(label, "new token")).map(([id]) => id);
}

/** The boxes to press to take the mint form from its start to the set each key names. */
const SETUP: Record<string, readonly DispatchTokenScope[]> = {
  "person,approve": [],
  read: ["person", "read"],
  "person,read": ["approve", "read"],
};

/** The section with no token listed, its mint form at its start. */
function renderMintForm() {
  spy(spyOn(api, "listAgentTokens").mockResolvedValue([]));
  renderSection();
}

// The mint form's state table, one test a row: from the state the row names, the one press it
// names leaves the boxes holding the result it names, and no box is ever disabled for the rules.
const STATE_TABLE: readonly {
  state: string;
  holds: readonly DispatchTokenScope[];
  press: DispatchTokenScope;
  result: readonly DispatchTokenScope[];
}[] = [
  {
    state: "at its start (person and approve on)",
    holds: ["person", "approve"],
    press: "read",
    result: ["person", "read"],
  },
  { state: "with read on alone", holds: ["read"], press: "approve", result: ["person", "approve"] },
  {
    state: "with read and person on",
    holds: ["person", "read"],
    press: "approve",
    result: ["person", "approve"],
  },
  { state: "with read on alone", holds: ["read"], press: "person", result: ["person", "read"] },
  {
    state: "with read and person on",
    holds: ["person", "read"],
    press: "person",
    result: ["read"],
  },
  {
    state: "with approve and person on",
    holds: ["person", "approve"],
    press: "person",
    result: [],
  },
  { state: "with read on alone", holds: ["read"], press: "read", result: [] },
];

for (const row of STATE_TABLE) {
  const ticks = !row.holds.includes(row.press);
  const event = `${ticks ? "ticking" : "clearing"} ${LABELS[row.press]}`;
  const result = row.result.length === 0 ? "nothing" : row.result.join(" and ");
  test(`the mint form ${row.state}: ${event} leaves ${result} on`, async () => {
    const user = userEvent.setup();
    renderMintForm();
    for (const scope of SETUP[row.holds.join(",")] ?? []) {
      await user.click(box(LABELS[scope], "new token"));
    }
    expect(formHolds()).toEqual([...row.holds]);

    await user.click(box(LABELS[row.press], "new token"));
    expect(formHolds()).toEqual([...row.result]);
    for (const [, label] of MINT_BOXES) {
      expect(box(label, "new token").hasAttribute("data-disabled")).toBe(false);
    }
  });
}

test("the mint form sends read and person for a token that reads as its person", async () => {
  const user = userEvent.setup();
  const createAgentToken = spy(
    spyOn(api, "createAgentToken").mockResolvedValue({
      ...token,
      id: "22222222-2222-2222-2222-222222222222",
      name: "reader",
      scopes: ["person", "read"],
      token: plaintext,
    })
  );
  renderMintForm();

  await user.click(box("Approve and control credentials", "new token"));
  await user.click(box("Read only", "new token"));
  expect(formHolds()).toEqual(["person", "read"]);
  await user.click(screen.getByLabelText("Token label"));
  await user.paste("reader");
  await user.click(screen.getByRole("button", { name: "New token" }));
  await waitFor(() =>
    expect(createAgentToken).toHaveBeenCalledWith(
      { name: "reader", scopes: ["person", "read"] },
      keyedAttempt
    )
  );
  // The form is back at its start for the next token.
  await waitFor(() => expect(formHolds()).toEqual(["person", "approve"]));
  expect(screen.getByLabelText("Token label")).toHaveProperty("value", "");
});

test("the mint form sends read alone for a token that only reads", async () => {
  const user = userEvent.setup();
  const createAgentToken = spy(
    spyOn(api, "createAgentToken").mockResolvedValue({
      ...token,
      id: "44444444-4444-4444-4444-444444444444",
      name: "plain-reader",
      scopes: ["read"],
      token: "dsp_abcdefghijklmnopqrstuvwxyz0123456789-HIJKLMN",
    })
  );
  renderMintForm();

  for (const scope of SETUP.read ?? []) await user.click(box(LABELS[scope], "new token"));
  expect(formHolds()).toEqual(["read"]);
  await user.click(screen.getByLabelText("Token label"));
  await user.paste("plain-reader");
  await user.click(screen.getByRole("button", { name: "New token" }));
  await waitFor(() =>
    expect(createAgentToken).toHaveBeenCalledWith(
      { name: "plain-reader", scopes: ["read"] },
      keyedAttempt
    )
  );
});

// A read-only token's scopes never change, so its row shows them as words and offers no box.
test("a read-only token's details show its scopes and offer no box to change them", async () => {
  const reader: AgentToken = {
    ...token,
    id: "33333333-3333-3333-3333-333333333333",
    name: "reader",
    scopes: ["read", "person"],
  };
  spy(spyOn(api, "listAgentTokens").mockResolvedValue([reader, token]));
  const setAgentTokenScopes = spy(spyOn(api, "setAgentTokenScopes"));
  const user = userEvent.setup();
  renderSection();

  await openToken(user, "reader");
  const shown = await screen.findByRole("list", { name: "What reader may do" });
  expect(Array.from(shown.querySelectorAll("li"), (item) => item.textContent)).toEqual([
    "Act as you",
    "Read only",
  ]);
  for (const [, label] of MINT_BOXES) {
    expect(screen.queryByRole("checkbox", { name: `${label} (reader)` })).toBeNull();
  }
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await openToken(user, "architect");
  expect(isOn("Act as you", "architect")).toBe(true);
  expect(isOn("Approve and control credentials", "architect")).toBe(true);
  expect(screen.queryByRole("checkbox", { name: "Read only (architect)" })).toBeNull();
  expect(setAgentTokenScopes).not.toHaveBeenCalled();
});

/** A live token labelled `name`, made `offsetMs` from now. */
function madeAt(id: string, name: string, offsetMs: number): AgentToken {
  return { ...token, created_at: new Date(Date.now() + offsetMs).toISOString(), id, name };
}

const LOST_NOTE =
  "Token “reviewer” was made, but Dispatch lost its answer, so it may take a moment to appear. Its value is shown only once and was lost with the answer, so revoke it and mint another.";

/** The section, its mint answered `409 KEY_COMMITTED` and its list then read as `listed`; the
 *  list read before the press holds those of `listed` made before it. `boxes` are the mint form's
 *  boxes pressed before New token. */
async function mintLostWith(
  user: UserEvent,
  listed: AgentToken[],
  boxes: readonly DispatchTokenScope[] = []
) {
  const now = Date.now();
  spy(
    spyOn(api, "listAgentTokens")
      .mockResolvedValueOnce(listed.filter((made) => Date.parse(made.created_at) <= now))
      .mockResolvedValue(listed)
  );
  const lostMint = Promise.withResolvers<never>();
  const createAgentToken = spy(
    spyOn(api, "createAgentToken")
      .mockReturnValueOnce(lostMint.promise)
      .mockResolvedValue({
        ...token,
        id: "replacement",
        name: "reviewer",
        token: "dsp_replacement",
      })
  );
  const revokeAgentToken = spy(spyOn(api, "revokeAgentToken").mockResolvedValue());
  renderSection();
  await screen.findAllByRole("cell", { name: "dsp_AbCdEf12…" });
  const label = screen.getByLabelText<HTMLInputElement>("Token label");
  await user.click(label);
  await user.paste("reviewer");
  for (const scope of boxes) await user.click(box(LABELS[scope], "new token"));
  await user.click(screen.getByRole("button", { name: "New token" }));
  await act(async () => {
    lostMint.reject(new ApiError(409, { code: "KEY_COMMITTED", error: "already made" }));
  });
  await screen.findByText(LOST_NOTE);
  return { createAgentToken, label, revokeAgentToken };
}

/** The question the replace offer asks before it revokes `made`. */
const questionFor = (made: AgentToken) =>
  `Revoke “${made.name}”, created ${new Date(made.created_at).toLocaleString()}?`;

// A mint Dispatch made and lost the answer to made a token whose value is gone. The form lets go
// of its label, so a second press mints nothing. Once the list is read again, the one live token
// of that label made since the press, never an older one, is offered for revoking, and the reader
// confirms it before it is revoked and another minted holding what it held.
test("a mint answered KEY_COMMITTED offers the one token made since the press, confirmed first", async () => {
  const user = userEvent.setup();
  const older = madeAt("older", "reviewer", -86_400_000);
  const lost = madeAt("lost", "reviewer", 60_000);
  const page = await mintLostWith(user, [lost, older, token]);

  expect(page.label.value).toBe("");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  // The form submitted with no control pressed: user-event has no form for submit.
  fireEvent.submit(page.label.closest("form") as HTMLFormElement);
  await act(() => settle());
  expect(page.createAgentToken).toHaveBeenCalledTimes(1);

  const replace = await screen.findByRole("button", { name: "Revoke it and mint another" });
  await user.click(replace);
  await answer(user, questionFor(lost), "Cancel");
  expect(page.revokeAgentToken).not.toHaveBeenCalled();

  const revoked = Promise.withResolvers<void>();
  page.revokeAgentToken.mockReturnValueOnce(revoked.promise);
  await user.click(replace);
  await answer(user, questionFor(lost), "Revoke and mint another");
  await waitFor(() => expect(page.revokeAgentToken).toHaveBeenCalledWith(lost.id, keyedAttempt));
  await act(async () => {
    revoked.resolve();
  });
  await waitFor(() => expect(page.createAgentToken).toHaveBeenCalledTimes(2));
  expect(page.createAgentToken.mock.calls[1]?.[0]).toEqual({
    name: "reviewer",
    scopes: ["person", "approve"],
  });
  expect(await screen.findByText("dsp_replacement")).toBeDefined();
  expect(screen.queryByText(LOST_NOTE)).not.toBeInTheDocument();
  expect(page.revokeAgentToken).toHaveBeenCalledTimes(1);
});

test("a lost mint with no token made since the press says so and revokes nothing", async () => {
  const older = madeAt("older", "reviewer", -86_400_000);
  const revoked = { ...madeAt("revoked", "reviewer", 60_000), revoked_at: "2099-01-01T00:00:00Z" };
  const page = await mintLostWith(userEvent.setup(), [older, revoked, token]);

  expect(
    await screen.findByText(
      "No live token “reviewer” made since you pressed New token is listed, so none was revoked."
    )
  ).toBeDefined();
  expect(
    screen.queryByRole("button", { name: "Revoke it and mint another" })
  ).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Revoke the one created/ })).not.toBeInTheDocument();
  expect(page.revokeAgentToken).not.toHaveBeenCalled();
});

test("a lost mint with several tokens made since the press lists them and revokes the one picked", async () => {
  const user = userEvent.setup();
  const first = madeAt("first", "reviewer", 60_000);
  const second = madeAt("second", "reviewer", 120_000);
  const page = await mintLostWith(user, [first, second, token]);

  expect(
    await screen.findByText(
      "2 live tokens “reviewer” were made since you pressed New token. Pick the one to revoke:"
    )
  ).toBeDefined();
  const picks = screen.getAllByRole("button", { name: /^Revoke the one created/ });
  expect(picks.map((pick) => pick.textContent)).toEqual([
    `Revoke the one created ${new Date(second.created_at).toLocaleString()}`,
    `Revoke the one created ${new Date(first.created_at).toLocaleString()}`,
  ]);
  expect(
    screen.queryByRole("button", { name: "Revoke it and mint another" })
  ).not.toBeInTheDocument();

  await user.click(picks[1] as HTMLElement);
  await answer(user, questionFor(first), "Revoke and mint another");
  await waitFor(() => expect(page.revokeAgentToken).toHaveBeenCalledWith(first.id, keyedAttempt));
  await waitFor(() => expect(page.createAgentToken).toHaveBeenCalledTimes(2));
  expect(page.revokeAgentToken).toHaveBeenCalledTimes(1);
});

test("a lost read-only mint is replaced by a read-only token", async () => {
  const user = userEvent.setup();
  const lost: AgentToken = { ...madeAt("lost", "reviewer", 60_000), scopes: ["read", "person"] };
  const page = await mintLostWith(user, [lost, token], ["approve", "read"]);

  expect(page.createAgentToken.mock.calls[0]?.[0]).toEqual({
    name: "reviewer",
    scopes: ["person", "read"],
  });
  await user.click(await screen.findByRole("button", { name: "Revoke it and mint another" }));
  await answer(user, questionFor(lost), "Revoke and mint another");
  await waitFor(() => expect(page.revokeAgentToken).toHaveBeenCalledWith(lost.id, keyedAttempt));
  await waitFor(() => expect(page.createAgentToken).toHaveBeenCalledTimes(2));
  expect(page.createAgentToken.mock.calls[1]?.[0]).toEqual({
    name: "reviewer",
    scopes: ["person", "read"],
  });
});

/** The section with `listed` read, and the list then asked again with that read's answer held on
 *  `staleRead`, so it is still out when a write the row makes lands. */
async function renderWithListReadOut(listed: AgentToken[]): Promise<{
  listAgentTokens: Mock<typeof api.listAgentTokens>;
  staleRead: ReturnType<typeof Promise.withResolvers<AgentToken[]>>;
}> {
  const staleRead = Promise.withResolvers<AgentToken[]>();
  const listAgentTokens = spy(
    spyOn(api, "listAgentTokens")
      .mockResolvedValueOnce(listed)
      .mockReturnValueOnce(staleRead.promise)
  );
  const queryClient = renderSection();
  await screen.findByRole("cell", { name: "dsp_AbCdEf12…" });
  await act(async () => {
    void queryClient.invalidateQueries({ queryKey: ["agent-tokens"] });
  });
  expect(listAgentTokens).toHaveBeenCalledTimes(2);
  return { listAgentTokens, staleRead };
}

/** The prefix cell of every token the section lists, top to bottom. */
function listedPrefixes(): (string | null)[] {
  return screen.getAllByRole("cell", { name: /^dsp_/ }).map((cell) => cell.textContent);
}

test("a list read asked before a mint answered does not drop the token the mint made", async () => {
  const user = userEvent.setup();
  const page = await renderWithListReadOut([token]);
  const reviewer: AgentToken = {
    ...token,
    id: "22222222-2222-2222-2222-222222222222",
    name: "reviewer",
    prefix: "ZyXw9876",
  };
  const minted = Promise.withResolvers<CreatedAgentToken>();
  const createAgentToken = spy(spyOn(api, "createAgentToken").mockReturnValue(minted.promise));

  await user.click(screen.getByLabelText("Token label"));
  await user.paste("reviewer");
  await user.click(screen.getByRole("button", { name: "New token" }));
  await waitFor(() => expect(createAgentToken).toHaveBeenCalledTimes(1));
  page.listAgentTokens.mockResolvedValueOnce([reviewer, token]);
  await act(async () => {
    minted.resolve({ ...reviewer, token: "dsp_ZyXw9876abcdefghijklmnopqrstuvwxyz0123456789" });
  });
  await waitFor(() => expect(listedPrefixes()).toEqual(["dsp_ZyXw9876…", "dsp_AbCdEf12…"]));

  await act(async () => {
    page.staleRead.resolve([token]);
    await settle();
  });
  expect(listedPrefixes()).toEqual(["dsp_ZyXw9876…", "dsp_AbCdEf12…"]);
  expect(page.listAgentTokens).toHaveBeenCalledTimes(3);
});

test("a list read asked before a revoke answered does not show the revoked token live again", async () => {
  const user = userEvent.setup();
  const page = await renderWithListReadOut([token]);
  const revoked = Promise.withResolvers<void>();
  const revokeAgentToken = spy(spyOn(api, "revokeAgentToken").mockReturnValue(revoked.promise));

  await user.click(screen.getByRole("button", { name: "Revoke architect" }));
  await answer(user, "Revoke architect?", "Revoke");
  await waitFor(() => expect(revokeAgentToken).toHaveBeenCalledWith(token.id, keyedAttempt));
  page.listAgentTokens.mockResolvedValueOnce([{ ...token, revoked_at: "2026-09-13T00:00:00Z" }]);
  await act(async () => {
    revoked.resolve();
  });
  await waitFor(() => expect(screen.queryByText("Revoked")).not.toBeNull());

  await act(async () => {
    page.staleRead.resolve([token]);
    await settle();
  });
  expect(screen.queryByText("Revoked")).not.toBeNull();
  expect(screen.queryByRole("button", { name: "Revoke architect" })).toBeNull();
  expect(page.listAgentTokens).toHaveBeenCalledTimes(3);
});

test("a list read asked before a scope change answered does not put back the scopes it replaced", async () => {
  const user = userEvent.setup();
  const personOnly: AgentToken = { ...token, scopes: ["person"] };
  const both: AgentToken = { ...personOnly, scopes: ["person", "approve"] };
  const page = await renderWithListReadOut([personOnly]);
  const changed = Promise.withResolvers<AgentToken>();
  const setAgentTokenScopes = spy(
    spyOn(api, "setAgentTokenScopes").mockReturnValue(changed.promise)
  );

  await openToken(user, "architect");
  await user.click(box("Approve and control credentials", "architect"));
  await waitFor(() =>
    expect(setAgentTokenScopes).toHaveBeenCalledWith(
      personOnly.id,
      ["person", "approve"],
      keyedAttempt
    )
  );
  page.listAgentTokens.mockResolvedValueOnce([both]);
  await act(async () => {
    changed.resolve(both);
  });
  await waitFor(() => expect(isOn("Approve and control credentials", "architect")).toBe(true));

  await act(async () => {
    page.staleRead.resolve([personOnly]);
    await settle();
  });
  expect(isOn("Approve and control credentials", "architect")).toBe(true);
  expect(isOn("Act as you", "architect")).toBe(true);
  expect(page.listAgentTokens).toHaveBeenCalledTimes(3);
});

// A mint the reader stopped may have been made: the form says so, and that its Retry asks again
// under the mint's key, rather than a failure it cannot know of.
test("a mint the reader stopped says Retry asks again under its key", async () => {
  spy(spyOn(api, "listAgentTokens").mockResolvedValue([]));
  spy(
    spyOn(api, "createAgentToken").mockRejectedValue(
      new NetworkError("/api/v1/me/agent-tokens", new TypeError("Failed to fetch"))
    )
  );
  const queryClient = renderSection();
  await screen.findByText("No agent tokens yet.");
  jest.useFakeTimers();
  try {
    const user = userOnFakeClock();
    await user.click(screen.getByLabelText("Token label"));
    await user.paste("reviewer");
    await user.click(screen.getByRole("button", { name: "New token" }));
    await stopTheLateWrite(queryClient);
    expect(screen.getByRole("alert").querySelector('[data-slot="alert-title"]')?.textContent).toBe(
      stoppedWriteNote("the new agent token", "made", {
        method: "POST",
        stopped: new SendStoppedError(),
      })
    );
  } finally {
    realClock();
  }
});

test("a token's row is one line: what it may do is a cut caption, and its Revoke is the outline one every list has", async () => {
  spy(spyOn(api, "listAgentTokens").mockResolvedValue([token]));
  renderSection();

  const scopes = await screen.findByRole("cell", {
    name: "Act as you · Approve and control credentials",
  });
  expect(scopes.className).toContain("truncate");
  expect(scopes.querySelector("ul, input, [role=checkbox]")).toBeNull();
  const revoke = screen.getByRole("button", { name: "Revoke architect" });
  expect(revoke.getAttribute("data-variant")).toBe("outline");
  expect(revoke.getAttribute("data-size")).toBe("sm");
});

test("below 768 px each token is a line of its name and its last use, which opens its details", async () => {
  setWidth(390);
  const user = userEvent.setup();
  spy(spyOn(api, "listAgentTokens").mockResolvedValue([token]));
  const revokeAgentToken = spy(spyOn(api, "revokeAgentToken").mockResolvedValue());
  renderSection();

  const list = await screen.findByRole("list", { name: "Agent tokens" });
  expect(screen.queryByRole("table")).toBeNull();
  const line = within(list).getByRole("button", { name: /^architect/ });
  expect(line.textContent).toBe("architectNever used");

  await user.click(line);
  const details = within(await screen.findByRole("dialog", { name: "architect" }));
  expect(details.getByText("dsp_AbCdEf12…")).toBeDefined();
  expect(isOn("Act as you", "architect")).toBe(true);
  const revoke = details.getByRole("button", { name: "Revoke architect" });
  expect(revoke.getAttribute("data-variant")).toBe("outline");
  await user.click(revoke);
  await answer(user, "Revoke architect?", "Revoke");
  await waitFor(() => expect(revokeAgentToken).toHaveBeenCalledWith(token.id, keyedAttempt));
});
