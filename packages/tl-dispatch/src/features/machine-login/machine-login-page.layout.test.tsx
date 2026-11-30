import { afterEach, expect, spyOn, test } from "bun:test";
import { textBoxClass } from "@legion/ui/lib/typography";
import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApiError, api } from "@/upstream/api";
import type { RecordResponse } from "@/upstream/contract";
import {
  lookUpCode,
  machineLogin,
  pendingRecord,
  renderMachineLoginPage as renderPage,
} from "../../../tests/machine-logins";
import { formatMachineCode } from "./format-machine-code";

const record = pendingRecord();

const restores: (() => void)[] = [];
afterEach(() => {
  cleanup();
  for (const restore of restores.splice(0)) restore();
});

function stub(
  looked: RecordResponse = record,
  credentials = [machineLogin("cred-devbox", "devbox.example.com")]
) {
  const lookup = spyOn(api, "lookupMachineCredential").mockResolvedValue(looked);
  const logins = spyOn(api, "getMachineLogins").mockResolvedValue({ credentials });
  restores.push(
    () => lookup.mockRestore(),
    () => logins.mockRestore()
  );
}

const primaries = () =>
  screen
    .getAllByRole("button")
    .filter((button) => button.className.includes("bg-primary"))
    .map((button) => button.textContent);

async function lookUp(headline = "worker-7.example.com asks to start agent sessions as you") {
  await lookUpCode(userEvent.setup());
  return screen.findByRole("heading", { name: headline });
}

test("the one text box with one primary action: Look up, then Approve once a request shows", async () => {
  stub();
  const view = renderPage();
  // The code's section and the logins' table each take the text box's 720 px measure, set by the
  // box and not by the page; only a pane's list takes the full width (IV2).
  const code = view.container.querySelector('section[aria-labelledby="machine-code-heading"]');
  const logins = await screen.findByRole("region", { name: "Machine logins" });
  for (const block of [code, logins]) {
    expect(block?.parentElement?.className).toContain(textBoxClass);
    expect(block?.className).not.toMatch(/max-w-|-mx-|px-gutter/);
  }
  expect(primaries()).toEqual(["Look up"]);
  await lookUp();
  expect(primaries()).toEqual(["Approve"]);
  expect(screen.getByRole("button", { name: "Look up" }).className).toContain("border-input");
});

test("the code field has the focus when the page opens, so typing goes to it", async () => {
  stub();
  renderPage();
  await waitFor(() => expect(screen.getByLabelText("Code shown on the machine")).toHaveFocus());
});

test("an approval takes the focus to what it did, empties the field, and marks the new login", async () => {
  stub(record, [
    machineLogin("cred-devbox", "devbox.example.com"),
    machineLogin("cred-9", "worker-7.example.com"),
  ]);
  const approve = spyOn(api, "approveCredentialRecord").mockResolvedValue({
    credential_id: "cred-9",
    state: "approved",
  });
  restores.push(() => approve.mockRestore());
  renderPage();
  await lookUp();
  expect(screen.queryByText("New")).toBeNull();
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Approve" }));
  const outcome = await screen.findByText(/^Approved\./);
  await waitFor(() => expect(document.activeElement?.contains(outcome)).toBe(true));
  const field = screen.getByLabelText("Code shown on the machine");
  expect(field).toHaveValue("");
  // Nothing is left to do with that code, so no button leads until a new one is typed.
  expect(primaries()).toEqual([]);
  expect((await screen.findByText("New")).closest("tr")?.textContent).toContain("cred-9");
  await user.type(field, "efgh5678");
  expect(primaries()).toEqual(["Look up"]);
});

test("a code typed while an approval is out stays in the field, with the focus", async () => {
  stub();
  const answer = Promise.withResolvers<Awaited<ReturnType<typeof api.approveCredentialRecord>>>();
  const approve = spyOn(api, "approveCredentialRecord").mockReturnValue(answer.promise);
  restores.push(() => approve.mockRestore());
  renderPage();
  await lookUp();
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Approve" }));
  const field = screen.getByLabelText("Code shown on the machine");
  await user.clear(field);
  await user.type(field, "efgh");
  await act(async () => answer.resolve({ credential_id: "cred-9", state: "approved" }));
  await user.type(field, "5678");
  expect(await screen.findByText(/^Approved\./)).toBeDefined();
  expect(field).toHaveValue(formatMachineCode("efgh5678"));
  expect(field).toHaveFocus();
});

const decidedFirst = pendingRecord({
  decided: { at: "2026-09-27T00:05:00Z", credential_id: "cred-9", event: "approved" },
  state: "approved",
});

test("a decision someone made first empties the field once the lookup after it shows it", async () => {
  const lookups = spyOn(api, "lookupMachineCredential")
    .mockResolvedValueOnce(record)
    .mockResolvedValueOnce(decidedFirst);
  const logins = spyOn(api, "getMachineLogins").mockResolvedValue({ credentials: [] });
  // Dispatch made the decision already, so the write lands with no answer.
  const approve = spyOn(api, "approveCredentialRecord").mockRejectedValue(
    new ApiError(409, { code: "KEY_COMMITTED", error: "made" })
  );
  restores.push(
    () => lookups.mockRestore(),
    () => logins.mockRestore(),
    () => approve.mockRestore()
  );
  renderPage();
  await lookUp();
  await userEvent.setup().click(screen.getByRole("button", { name: "Approve" }));
  const outcome = await screen.findByText(/^Approved\./);
  expect(screen.getByLabelText("Code shown on the machine")).toHaveValue("");
  await waitFor(() => expect(document.activeElement?.contains(outcome)).toBe(true));
});

test("when the lookup after a decision someone made first fails, the code stays, with the focus", async () => {
  const lookups = spyOn(api, "lookupMachineCredential")
    .mockResolvedValueOnce(record)
    .mockRejectedValueOnce(new Error("offline"));
  const logins = spyOn(api, "getMachineLogins").mockResolvedValue({ credentials: [] });
  // Dispatch made the decision already, so the write lands with no answer.
  const approve = spyOn(api, "approveCredentialRecord").mockRejectedValue(
    new ApiError(409, { code: "KEY_COMMITTED", error: "made" })
  );
  restores.push(
    () => lookups.mockRestore(),
    () => logins.mockRestore(),
    () => approve.mockRestore()
  );
  renderPage();
  await lookUp();
  await userEvent.setup().click(screen.getByRole("button", { name: "Approve" }));
  const field = screen.getByLabelText("Code shown on the machine");
  await waitFor(() => expect(lookups).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(field).toHaveFocus());
  expect(field).toHaveValue(formatMachineCode("abcd1234"));
  expect(screen.getByRole("button", { name: "Look up" })).toBeEnabled();
});

test.each([
  [
    "a service's login, which shows Deny alone",
    { ...record, approver: "anyone", service: "legion-daemon" },
    "worker-7.example.com asks to start worker pods as legion-daemon",
  ],
  [
    "an expired login",
    { ...record, state: "expired" },
    "worker-7.example.com asked to start agent sessions as you",
  ],
] as const)("Look up stays the primary action for %s", async (_name, looked, headline) => {
  stub(looked);
  renderPage();
  await lookUp(headline);
  expect(primaries()).toEqual(["Look up"]);
});

test("the headline names the machine and what it asks, over its durations and its approver", async () => {
  stub();
  renderPage();
  const headline = await lookUp();
  const lasts = screen.getByText("Login lasts 15 minutes");
  const expires = screen.getByText(
    (_, element) => element?.tagName === "P" && /^Request expires/.test(element.textContent ?? "")
  );
  const approver = screen.getByText("Approver: ada");
  for (const row of [lasts, expires, approver]) expect(row.className).toContain("h-8");
  // The page's bar names the page; the record's headline carries no suffix of its own.
  expect(headline.textContent).not.toMatch(/Machine logins?$/);
  const title = screen.getByRole("heading", { level: 1 });
  expect(title.textContent).toBe("Machine logins");
  // The title is the text box's first block, on the gutter at every width, as a record's is; the
  // bar holds the way back alone, Settings, the page it lives under (IV4).
  const block = title.closest("[data-slot=record-title]");
  expect(block?.parentElement?.firstElementChild).toBe(block);
  expect(block?.parentElement?.className).toContain(textBoxClass);
  expect(title.closest("[data-slot=record-header]")).toBeNull();
  const back = screen.getByRole("link", { name: "Settings" });
  expect(back.getAttribute("href")).toBe("/settings");
  expect(back.closest("[data-slot=record-header]")?.textContent).toBe("Settings");
});

test("the policy text folds behind a marked trigger, and only the question's Revoke is destructive", async () => {
  stub();
  renderPage();
  const user = userEvent.setup();
  const section = within(await screen.findByRole("region", { name: "Machine logins" }));
  const revoke = await section.findByRole("button", {
    name: "Revoke the machine login for devbox.example.com, credential cred-devbox",
  });
  expect(revoke.getAttribute("data-variant")).toBe("outline");
  const how = section.getByRole("button", { name: "How machine logins work" });
  // One fold mark before the label, which turns and is never swapped (LR7).
  const mark = how.firstElementChild;
  expect(mark?.tagName.toLowerCase()).toBe("svg");
  expect(how.querySelectorAll("svg")).toHaveLength(1);
  expect(how.getAttribute("aria-expanded")).toBe("false");
  expect(section.queryByText(/^Every machine and every pod/)).toBeNull();
  await user.click(how);
  expect(section.getByText(/^Every machine and every pod/)).toBeDefined();
  expect(how.getAttribute("aria-expanded")).toBe("true");
  expect(how.firstElementChild).toBe(mark);
  await user.click(revoke);
  const question = await screen.findByRole("alertdialog");
  const confirm = within(question).getByRole("button", { name: "Revoke" });
  expect(confirm.getAttribute("data-variant")).toBe("destructive");
});
