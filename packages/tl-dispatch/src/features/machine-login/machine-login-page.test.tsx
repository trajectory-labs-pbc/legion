// Upstream's features/credentials/MachineLoginPage.test.tsx, against the rebuilt page.
import { expect, jest, spyOn, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { ApiError, api, NetworkError } from "@/upstream/api";
import type { DecisionResponse, RecordResponse } from "@/upstream/contract";
import { stoppedWriteNote, writesOf } from "@/upstream/writes";
import { lookUpCode, pendingRecord } from "../../../tests/machine-logins";
import { MemoryNavigationProvider } from "../../../tests/navigation";
import {
  keyedAttempt,
  realClock,
  stopTheLateWrite,
  userOnFakeClock,
} from "../../../tests/upstream";
import { MachineLoginPage } from "./machine-login-page";

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <MemoryNavigationProvider path="/credentials/machine">
      <QueryClientProvider client={queryClient}>
        <MachineLoginPage />
      </QueryClientProvider>
    </MemoryNavigationProvider>
  );
  return queryClient;
}

test("MLP-01 code -> lookup -> Approve posts the looked-up code", async () => {
  const user = userEvent.setup();
  const lookupMachineCredential = spyOn(api, "lookupMachineCredential").mockResolvedValue(
    pendingRecord()
  );
  const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({ credentials: [] });
  const approveCredentialRecord = spyOn(api, "approveCredentialRecord").mockResolvedValue({
    credential_id: "cred-9",
    state: "approved",
  });

  try {
    renderPage();
    await user.click(screen.getByLabelText("Code shown on the machine"));
    await user.paste("abcd1234");
    await user.click(screen.getByRole("button", { name: "Look up" }));

    await waitFor(() =>
      expect(lookupMachineCredential).toHaveBeenCalledWith("ABCD-1234", keyedAttempt)
    );
    expect(await screen.findByText("worker-7.example.com")).toBeDefined();

    await user.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(approveCredentialRecord).toHaveBeenCalledTimes(1));
    expect(approveCredentialRecord).toHaveBeenCalledWith(
      "req-2",
      { code: "ABCD-1234" },
      keyedAttempt
    );
  } finally {
    cleanup();
    lookupMachineCredential.mockRestore();
    getMachineLogins.mockRestore();
    approveCredentialRecord.mockRestore();
  }
});

test("MLP-02 a NO_SUCH_CODE lookup failure renders inline under the input", async () => {
  const user = userEvent.setup();
  const lookupMachineCredential = spyOn(api, "lookupMachineCredential").mockRejectedValue(
    new ApiError(404, { code: "NO_SUCH_CODE", error: "No pending request matches that code." })
  );
  const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({ credentials: [] });

  try {
    renderPage();
    await user.click(screen.getByLabelText("Code shown on the machine"));
    await user.paste("zzzz9999");
    await user.click(screen.getByRole("button", { name: "Look up" }));

    expect(await screen.findByText("No pending request matches that code.")).toBeDefined();
    expect(screen.queryByText("worker-7.example.com")).not.toBeInTheDocument();
  } finally {
    cleanup();
    lookupMachineCredential.mockRestore();
    getMachineLogins.mockRestore();
  }
});

// A 404 FEATURE_OFF or a 403 says nothing of the code. A 429 never reaches the field as a
// refusal: the lookup asks again under its key.
test.each([
  [404, "NO_SUCH_CODE", "true"],
  [404, "FEATURE_OFF", null],
  [403, "FORBIDDEN", null],
] as const)("MLP-20 the code field names a %i %s lookup failure", async (status, code, invalid) => {
  const user = userEvent.setup();
  const lookupMachineCredential = spyOn(api, "lookupMachineCredential").mockRejectedValue(
    new ApiError(status, { code, error: "The lookup was refused." })
  );
  const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({ credentials: [] });

  try {
    renderPage();
    const field = screen.getByLabelText("Code shown on the machine");
    await user.click(field);
    await user.paste("zzzz999");
    await user.click(screen.getByRole("button", { name: "Look up" }));

    await screen.findByRole("alert");
    expect(field).toHaveAccessibleDescription("The lookup was refused.");
    expect(field.getAttribute("aria-invalid")).toBe(invalid);
    // The failure is of the code looked up, not of a new one.
    await user.type(field, "9");
    expect(field).not.toHaveAttribute("aria-describedby");
    expect(field).not.toHaveAttribute("aria-invalid");
  } finally {
    cleanup();
    lookupMachineCredential.mockRestore();
    getMachineLogins.mockRestore();
  }
});

test("MLP-03 code -> lookup -> Deny posts the looked-up code too", async () => {
  const user = userEvent.setup();
  const lookupMachineCredential = spyOn(api, "lookupMachineCredential").mockResolvedValue(
    pendingRecord()
  );
  const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({ credentials: [] });
  const denyCredentialRecord = spyOn(api, "denyCredentialRecord").mockResolvedValue({
    state: "denied",
  });

  try {
    renderPage();
    await user.click(screen.getByLabelText("Code shown on the machine"));
    await user.paste("abcd1234");
    await user.click(screen.getByRole("button", { name: "Look up" }));

    await waitFor(() =>
      expect(lookupMachineCredential).toHaveBeenCalledWith("ABCD-1234", keyedAttempt)
    );
    expect(await screen.findByText("worker-7.example.com")).toBeDefined();

    await user.click(screen.getByRole("button", { name: "Deny" }));
    await waitFor(() => expect(denyCredentialRecord).toHaveBeenCalledTimes(1));
    expect(denyCredentialRecord).toHaveBeenCalledWith("req-2", { code: "ABCD-1234" }, keyedAttempt);
  } finally {
    cleanup();
    lookupMachineCredential.mockRestore();
    denyCredentialRecord.mockRestore();
    getMachineLogins.mockRestore();
  }
});

test("MLP-04 a pending service login offers Deny alone", async () => {
  const user = userEvent.setup();
  const lookupMachineCredential = spyOn(api, "lookupMachineCredential").mockResolvedValue(
    pendingRecord({ approver: "anyone", service: "legion-daemon" })
  );
  const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({ credentials: [] });
  const denyCredentialRecord = spyOn(api, "denyCredentialRecord").mockResolvedValue({
    state: "denied",
  });

  try {
    renderPage();
    await user.click(screen.getByLabelText("Code shown on the machine"));
    await user.paste("abcd1234");
    await user.click(screen.getByRole("button", { name: "Look up" }));

    await waitFor(() =>
      expect(lookupMachineCredential).toHaveBeenCalledWith("ABCD-1234", keyedAttempt)
    );
    expect(await screen.findByRole("button", { name: "Deny" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
    expect(screen.getByText("Approver: Anyone signed in to Dispatch")).toBeDefined();

    await user.click(screen.getByRole("button", { name: "Deny" }));
    await waitFor(() =>
      expect(denyCredentialRecord).toHaveBeenCalledWith(
        "req-2",
        { code: "ABCD-1234" },
        keyedAttempt
      )
    );
  } finally {
    cleanup();
    lookupMachineCredential.mockRestore();
    denyCredentialRecord.mockRestore();
    getMachineLogins.mockRestore();
  }
});

/** A fetch that failed, which the write is tried again after: it goes late, for the reader to stop. */
const dropped = () => new NetworkError("/api/v1/credential-requests", new TypeError("Failed"));

/** The page on the held clock, with the code looked up when `answerLookup` is given. */
async function stoppedPage(
  queryClient: QueryClient,
  answerLookup?: (record: RecordResponse) => void
) {
  const user = userOnFakeClock();
  render(
    <MemoryNavigationProvider path="/credentials/machine">
      <QueryClientProvider client={queryClient}>
        <MachineLoginPage />
      </QueryClientProvider>
    </MemoryNavigationProvider>
  );
  await user.click(screen.getByLabelText("Code shown on the machine"));
  await user.paste("abcd1234");
  await user.click(screen.getByRole("button", { name: "Look up" }));
  if (answerLookup !== undefined) {
    await act(async () => {
      answerLookup(pendingRecord());
    });
    await screen.findByText("worker-7.example.com");
  }
  return user;
}

test("MLP-05 a lookup the reader stopped says it may have been made", async () => {
  jest.useFakeTimers();
  const lookup = spyOn(api, "lookupMachineCredential").mockRejectedValue(dropped());
  const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({ credentials: [] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await stoppedPage(queryClient);
    await stopTheLateWrite(queryClient);
    expect(
      screen.getByText(
        stoppedWriteNote("the lookup of that code", "made", {
          anew: "Look up sends the code in the field as a new lookup.",
        })
      )
    ).toBeDefined();
  } finally {
    realClock();
    cleanup();
    queryClient.clear();
    lookup.mockRestore();
    getMachineLogins.mockRestore();
  }
});

test("MLP-20 the code field names a stopped lookup's note and stays valid", async () => {
  jest.useFakeTimers();
  const lookup = spyOn(api, "lookupMachineCredential").mockRejectedValue(dropped());
  const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({ credentials: [] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await stoppedPage(queryClient);
    await stopTheLateWrite(queryClient);
    const field = screen.getByLabelText("Code shown on the machine");
    expect(field).toHaveAttribute("aria-describedby", screen.getByRole("alert").id);
    expect(field).not.toHaveAttribute("aria-invalid");
  } finally {
    realClock();
    cleanup();
    queryClient.clear();
    lookup.mockRestore();
    getMachineLogins.mockRestore();
  }
});

test("MLP-06 an approval the reader stopped says it may have been made", async () => {
  jest.useFakeTimers();
  const lookedUp = Promise.withResolvers<RecordResponse>();
  const lookup = spyOn(api, "lookupMachineCredential").mockReturnValue(lookedUp.promise);
  const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({ credentials: [] });
  const approve = spyOn(api, "approveCredentialRecord").mockRejectedValue(dropped());
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    const user = await stoppedPage(queryClient, lookedUp.resolve);
    await user.click(screen.getByRole("button", { name: "Approve" }));
    await stopTheLateWrite(queryClient);
    expect(
      screen.getByText(
        stoppedWriteNote("the approval", "made", {
          anew: "Pressing Approve again sends a new approval.",
        })
      )
    ).toBeDefined();
  } finally {
    realClock();
    cleanup();
    queryClient.clear();
    lookup.mockRestore();
    getMachineLogins.mockRestore();
    approve.mockRestore();
  }
});

test("MLP-07 a denial the reader stopped says it may have been made", async () => {
  jest.useFakeTimers();
  const lookedUp = Promise.withResolvers<RecordResponse>();
  const lookup = spyOn(api, "lookupMachineCredential").mockReturnValue(lookedUp.promise);
  const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({ credentials: [] });
  const deny = spyOn(api, "denyCredentialRecord").mockRejectedValue(dropped());
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    const user = await stoppedPage(queryClient, lookedUp.resolve);
    await user.click(screen.getByRole("button", { name: "Deny" }));
    await stopTheLateWrite(queryClient);
    expect(
      screen.getByText(
        stoppedWriteNote("the denial", "made", { anew: "Pressing Deny again sends a new denial." })
      )
    ).toBeDefined();
  } finally {
    realClock();
    cleanup();
    queryClient.clear();
    lookup.mockRestore();
    getMachineLogins.mockRestore();
    deny.mockRestore();
  }
});

/** Each decision, the button pressed, the one that waits for it, and the call it sends. */
const DECISIONS: readonly (readonly [
  id: string,
  pressed: string,
  other: string,
  call: "approveCredentialRecord" | "denyCredentialRecord",
])[] = [
  ["MLP-08", "Approve", "Deny", "approveCredentialRecord"],
  ["MLP-10", "Deny", "Approve", "denyCredentialRecord"],
];

test.each(DECISIONS)(
  "%s %s keeps the focus while it is out, %s waits for it, and its refusal is announced",
  async (_id, pressed, other, call) => {
    const user = userEvent.setup();
    const lookup = spyOn(api, "lookupMachineCredential").mockResolvedValue(pendingRecord());
    const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({ credentials: [] });
    const answer = Promise.withResolvers<never>();
    const decide = spyOn(api, call).mockReturnValue(answer.promise);
    try {
      renderPage();
      await user.click(screen.getByLabelText("Code shown on the machine"));
      await user.paste("abcd1234");
      await user.click(screen.getByRole("button", { name: "Look up" }));
      const pressedButton = await screen.findByRole("button", { name: pressed });
      await user.click(pressedButton);
      await waitFor(() => expect(pressedButton).toHaveAttribute("aria-busy", "true"));
      expect(pressedButton).toHaveFocus();
      expect(screen.getByLabelText("Code shown on the machine")).toBeEnabled();
      const otherButton = screen.getByRole("button", { name: other });
      expect(otherButton).not.toHaveAttribute("aria-busy");
      // The guard would drop a second decision, so the other button does not offer one.
      expect(otherButton).toBeDisabled();
      answer.reject(new ApiError(409, { code: "DECIDED", error: "Someone decided it first." }));
      expect(await screen.findByRole("alert")).toHaveTextContent("Someone decided it first.");
      expect(otherButton).toBeEnabled();
    } finally {
      cleanup();
      lookup.mockRestore();
      getMachineLogins.mockRestore();
      decide.mockRestore();
    }
  }
);

test("MLP-09 Look up waits for a code, keeps the focus while it is out, and a refused lookup is announced", async () => {
  const user = userEvent.setup();
  const answer = Promise.withResolvers<never>();
  const lookup = spyOn(api, "lookupMachineCredential").mockReturnValue(answer.promise);
  const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({ credentials: [] });
  try {
    renderPage();
    const button = screen.getByRole("button", { name: "Look up" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    await user.click(screen.getByLabelText("Code shown on the machine"));
    await user.paste("abcd1234");
    await user.click(button);
    await waitFor(() => expect(button).toHaveAttribute("aria-busy", "true"));
    expect(button).toHaveFocus();
    expect(screen.getByLabelText("Code shown on the machine")).toBeEnabled();
    answer.reject(new ApiError(404, { code: "NOT_FOUND", error: "No login waits on that code." }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No login waits on that code.");
  } finally {
    cleanup();
    lookup.mockRestore();
    getMachineLogins.mockRestore();
  }
});

test("MLP-29 Look up with no code takes the focus, says to enter the code and sends nothing", async () => {
  const user = userEvent.setup();
  const answer = Promise.withResolvers<RecordResponse>();
  const lookup = spyOn(api, "lookupMachineCredential").mockReturnValue(answer.promise);
  const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({ credentials: [] });
  try {
    renderPage();
    const field = screen.getByLabelText("Code shown on the machine");
    const button = screen.getByRole("button", { name: "Look up" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveAccessibleDescription("Enter the code shown on the machine.");
    await user.click(field);
    await user.keyboard("{Enter}");
    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(lookup).not.toHaveBeenCalled();

    await user.click(field);
    await user.paste("abcd1234");
    expect(button).not.toHaveAttribute("aria-disabled");
    expect(button).not.toHaveAttribute("aria-describedby");
    await user.click(button);
    await waitFor(() => expect(button).toHaveAttribute("aria-busy", "true"));

    // A field emptied while the lookup is out leaves the button busy, not waiting for a code.
    await user.clear(field);
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toHaveAttribute("aria-describedby");
    await user.keyboard("{Enter}");
    expect(lookup).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => answer.resolve(pendingRecord()));
    cleanup();
    lookup.mockRestore();
    getMachineLogins.mockRestore();
  }
});

/** The names of the writes the tab's storage holds. */
const storedWrites = () =>
  Array.from({ length: window.sessionStorage.length }, (_, at) =>
    window.sessionStorage.key(at)
  ).filter((name) => name?.startsWith("dispatch.write:"));

// The requests go through the client, not a stub of `api`: the write store keeps a request it saw.
test.each([
  ["a lookup", undefined],
  ["an approval", "Approve"],
  ["a denial", "Deny"],
] as const)(
  "MLP-28 the code of %s still out is in no storage of the tab, and leaving still asks first",
  async (_write, press) => {
    const user = userEvent.setup();
    const out = Promise.withResolvers<Response>();
    const respond = (input: Parameters<typeof fetch>[0]) =>
      press !== undefined && String(input).endsWith("/machine-lookup")
        ? Promise.resolve(Response.json(pendingRecord()))
        : out.promise;
    const fetched = spyOn(globalThis, "fetch").mockImplementation(
      Object.assign(respond, { preconnect: fetch.preconnect })
    );
    const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({ credentials: [] });
    const queryClient = renderPage();
    try {
      // The store keeps a write only for a reader it knows.
      queryClient.setQueryData(["whoami"], { event_head: "0", kind: "user", login: "alice" });
      await lookUpCode(user);
      if (press !== undefined) {
        await user.click(await screen.findByRole("button", { name: press }));
      }
      await waitFor(() => expect(fetched).toHaveBeenCalledTimes(press === undefined ? 1 : 2));
      expect(JSON.stringify(fetched.mock.calls.at(-1)?.[1]?.body)).toContain("ABCD-1234");
      expect(storedWrites()).toEqual([]);
      const leaving = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(leaving);
      expect(leaving.defaultPrevented).toBe(true);
    } finally {
      cleanup();
      writesOf(queryClient).clear();
      fetched.mockRestore();
      getMachineLogins.mockRestore();
      window.sessionStorage.clear();
    }
  }
);

/** Stubs the lookup of `record`, an empty logins list, and an approval `approve` answers. */
function stubSignIn(
  record: RecordResponse,
  approve: () => Promise<DecisionResponse> = async () => ({
    credential_id: "cred-9",
    state: "approved",
  })
) {
  const lookup = spyOn(api, "lookupMachineCredential").mockResolvedValue(record);
  const logins = spyOn(api, "getMachineLogins").mockResolvedValue({ credentials: [] });
  const approval = spyOn(api, "approveCredentialRecord").mockImplementation(approve);
  return {
    approval,
    restore: () => {
      cleanup();
      lookup.mockRestore();
      logins.mockRestore();
      approval.mockRestore();
    },
  };
}

test("MLP-11 a Dispatch sign-in shows its asked scopes and sends the ticked subset", async () => {
  const user = userEvent.setup();
  const { approval, restore } = stubSignIn(pendingRecord({ dispatch_scopes: ["person"] }));
  try {
    renderPage();
    await lookUpCode(user);

    const person = await screen.findByRole("checkbox", { name: "Act as you" });
    expect(person).toBeChecked();
    expect(
      screen.getByText(
        "Whatever is ticked, approving lets this session or tool write in Dispatch and work on Envoy as its own session within your projects, and it reads no secret; Act as you adds acting as you."
      )
    ).toBeDefined();

    await user.click(person);
    await user.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() =>
      expect(approval).toHaveBeenCalledWith(
        "req-2",
        { code: "ABCD-1234", scopes: [] },
        keyedAttempt
      )
    );
  } finally {
    restore();
  }
});

test("MLP-12 an approved Dispatch sign-in names the scopes Approve sent, not the ones it asked", async () => {
  const user = userEvent.setup();
  const { restore } = stubSignIn(pendingRecord({ dispatch_scopes: ["person"] }));
  try {
    renderPage();
    await lookUpCode(user);
    await user.click(await screen.findByRole("checkbox", { name: "Act as you" }));
    await user.click(screen.getByRole("button", { name: "Approve" }));

    expect(
      await screen.findByText(
        "Approved. worker-7.example.com is signed in to Dispatch with no scope."
      )
    ).toBeDefined();
  } finally {
    restore();
  }
});

// A sign-in's reason tells it from another sign-in of the same host, so its decided view names it.
test("MLP-13 an approved Dispatch sign-in with a reason names it beside its host", async () => {
  const user = userEvent.setup();
  const { restore } = stubSignIn(
    pendingRecord({ dispatch_scopes: ["person"], reason: "the release tool" })
  );
  try {
    renderPage();
    await lookUpCode(user);
    await user.click(await screen.findByRole("button", { name: "Approve" }));

    expect(
      await screen.findByText(
        "Approved. worker-7.example.com (the release tool) is signed in to Dispatch with Act as you."
      )
    ).toBeDefined();
  } finally {
    restore();
  }
});

// The success view names the scopes the press carried: a box unticked while the approval is still
// out changes neither the request nor what the view says once it is answered.
test("MLP-14 an approval still out keeps the scopes its press sent, whatever the boxes hold after", async () => {
  const user = userEvent.setup();
  // Held, and given inside `act` after the press, as docs/testing.md ("The act rule of a Dispatch
  // unit test") says.
  const decided = Promise.withResolvers<DecisionResponse>();
  const { approval, restore } = stubSignIn(
    pendingRecord({ dispatch_scopes: ["person"] }),
    () => decided.promise
  );
  try {
    renderPage();
    await lookUpCode(user);
    const person = await screen.findByRole("checkbox", { name: "Act as you" });
    await user.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() =>
      expect(approval).toHaveBeenCalledWith(
        "req-2",
        { code: "ABCD-1234", scopes: ["person"] },
        keyedAttempt
      )
    );

    await user.click(person);
    await act(async () => {
      decided.resolve({ credential_id: "cred-9", state: "approved" });
    });

    expect(
      await screen.findByText(
        "Approved. worker-7.example.com is signed in to Dispatch with Act as you."
      )
    ).toBeDefined();
    expect(approval).toHaveBeenCalledTimes(1);
  } finally {
    restore();
  }
});

// A broker newer than this page may take a scope the page has no words for. The page draws the
// word as itself, unticked, so the person never approves a scope the page did not show them.
test("MLP-15 a Dispatch sign-in's unknown scope shows as its word, unticked, and is sent only once ticked", async () => {
  const user = userEvent.setup();
  const { approval, restore } = stubSignIn(
    pendingRecord({ dispatch_scopes: ["person", "triage"] })
  );
  try {
    renderPage();
    await lookUpCode(user);

    const person = await screen.findByRole("checkbox", { name: "Act as you" });
    const triage = screen.getByRole("checkbox", { name: "triage" });
    expect(person).toBeChecked();
    expect(triage).not.toBeChecked();
    expect(triage).toHaveAccessibleDescription(
      "This page does not know what this scope allows: tick it only if you do."
    );

    await user.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() =>
      expect(approval).toHaveBeenCalledWith(
        "req-2",
        { code: "ABCD-1234", scopes: ["person"] },
        keyedAttempt
      )
    );
    expect(
      await screen.findByText(
        "Approved. worker-7.example.com is signed in to Dispatch with Act as you."
      )
    ).toBeDefined();
  } finally {
    restore();
  }
});

// p0 lets the session make work P0, which the person gives one sign-in only by ticking it: the
// page draws it in its Settings words and unticked, though the sign-in asked for it.
test("MLP-16 a Dispatch sign-in asking for p0 draws it unticked, and Approve without ticking it sends no p0", async () => {
  const user = userEvent.setup();
  const { approval, restore } = stubSignIn(pendingRecord({ dispatch_scopes: ["p0", "person"] }));
  try {
    renderPage();
    await lookUpCode(user);

    const p0 = await screen.findByRole("checkbox", { name: "Set P0" });
    expect(p0).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Act as you" })).toBeChecked();
    expect(p0).toHaveAccessibleDescription(
      "Makes work P0: sets P0, or moves, clears or files work under a P0 issue."
    );

    await user.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() =>
      expect(approval).toHaveBeenCalledWith(
        "req-2",
        { code: "ABCD-1234", scopes: ["person"] },
        keyedAttempt
      )
    );
    expect(
      await screen.findByText(
        "Approved. worker-7.example.com is signed in to Dispatch with Act as you."
      )
    ).toBeDefined();
  } finally {
    restore();
  }
});

// The control of the row above: the same sign-in, with the person ticking p0, sends it.
test("MLP-17 a Dispatch sign-in's p0, once its person ticks it, is sent with the approval", async () => {
  const user = userEvent.setup();
  const { approval, restore } = stubSignIn(pendingRecord({ dispatch_scopes: ["p0", "person"] }));
  try {
    renderPage();
    await lookUpCode(user);

    const p0 = await screen.findByRole("checkbox", { name: "Set P0" });
    await user.click(p0);
    expect(p0).toBeChecked();

    await user.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() =>
      expect(approval).toHaveBeenCalledWith(
        "req-2",
        { code: "ABCD-1234", scopes: ["person", "p0"] },
        keyedAttempt
      )
    );
    expect(
      await screen.findByText(
        "Approved. worker-7.example.com is signed in to Dispatch with Act as you, Set P0."
      )
    ).toBeDefined();
  } finally {
    restore();
  }
});

// With no box to tick, the page says nothing of what is ticked and nothing of Act as you.
test("MLP-18 a Dispatch sign-in that asks for no scope says so, and only what approving it allows", async () => {
  const user = userEvent.setup();
  const { restore } = stubSignIn(pendingRecord({ dispatch_scopes: [] }));
  try {
    renderPage();
    await lookUpCode(user);

    expect(await screen.findByText("It asks for no scope.")).toBeDefined();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(
      screen.getByText(
        "Approving lets this session or tool write in Dispatch and work on Envoy as its own session within your projects, and it reads no secret."
      )
    ).toBeDefined();
    expect(screen.queryByText(/Whatever is ticked/)).toBeNull();
    expect(screen.queryByText(/Act as you/)).toBeNull();
  } finally {
    restore();
  }
});

// A sign-in looked up once decided carries the scopes it asked for, not the ones approved, so its
// line names the asked scopes as asked and sends the person to the list that names the approved.
test("MLP-19 a Dispatch sign-in looked up once approved names what it asked for, not what was approved", async () => {
  const user = userEvent.setup();
  const { restore } = stubSignIn(
    pendingRecord({
      decided: { at: "2026-09-27T00:05:00Z", credential_id: "cred-9", event: "approved" },
      dispatch_scopes: ["person"],
      state: "approved",
    })
  );
  try {
    renderPage();
    await lookUpCode(user);

    expect(
      await screen.findByText(
        "Approved. worker-7.example.com is signed in to Dispatch. It asked for Act as you; Live logins below names the scopes approved."
      )
    ).toBeDefined();
    expect(
      screen.getByRole("heading", { name: "worker-7.example.com asked to sign in to Dispatch" })
    ).toBeDefined();
  } finally {
    restore();
  }
});

// The refusal names its scope only in its message, so the page can tie it to no box.
test("MLP-21 a Dispatch sign-in's approval refused for a scope shows under the decision buttons and marks no box", async () => {
  const user = userEvent.setup();
  const refusal = 'the scope "triage" is not consentable';
  const { restore } = stubSignIn(pendingRecord({ dispatch_scopes: ["person", "triage"] }), () =>
    Promise.reject(new ApiError(400, { code: "SCOPE_NOT_CONSENTABLE", error: refusal }))
  );
  try {
    renderPage();
    await lookUpCode(user);

    const person = await screen.findByRole("checkbox", { name: "Act as you" });
    const triage = screen.getByRole("checkbox", { name: "triage" });
    await user.click(triage);
    const approve = screen.getByRole("button", { name: "Approve" });
    await user.click(approve);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(refusal);
    expect(alert.previousElementSibling).toBe(approve.parentElement);
    for (const box of [person, triage]) {
      expect(box).not.toHaveAttribute("aria-invalid");
      expect(box).not.toHaveAccessibleDescription(expect.stringContaining(refusal));
    }
  } finally {
    restore();
  }
});

test("MLP-30 a Dispatch sign-in asking for issue-create offers and approves Create issues alone", async () => {
  const user = userEvent.setup();
  const { approval, restore } = stubSignIn(pendingRecord({ dispatch_scopes: ["issue-create"] }));
  try {
    renderPage();
    await lookUpCode(user);

    expect(await screen.findByRole("checkbox", { name: "Create issues" })).toBeChecked();
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() =>
      expect(approval).toHaveBeenCalledWith(
        "req-2",
        { code: "ABCD-1234", scopes: ["issue-create"] },
        keyedAttempt
      )
    );
  } finally {
    restore();
  }
});

const boxAccount = "workstations@example-project.iam.gserviceaccount.com";
const boxThumbprint = "NzbLsXh8uDCcd-6MNwXF4W_7noWXFZAfHkxZsRGC9Xs";

/** Looks up a box-approve request, which names a box key but asks for no Dispatch sign-in scope,
 *  then runs `check` with the page's query client. */
async function lookUpBoxApprove(check: (user: UserEvent, client: QueryClient) => Promise<void>) {
  const user = userEvent.setup();
  const lookup = spyOn(api, "lookupMachineCredential").mockResolvedValue(
    pendingRecord({
      identifiers: [],
      kind: "person_signin_approve",
      lifetime_seconds: null,
      machine_account: boxAccount,
      rules_version: "",
      thumbprint: boxThumbprint,
    })
  );
  const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({ credentials: [] });
  try {
    const queryClient = renderPage();
    await lookUpCode(user);
    await screen.findByRole("button", { name: "Approve" });
    await check(user, queryClient);
  } finally {
    cleanup();
    lookup.mockRestore();
    getMachineLogins.mockRestore();
  }
}

test("MLP-22 a box-approve request shows its machine, its key and an unticked approve choice", async () => {
  await lookUpBoxApprove(async () => {
    expect(
      screen.getByRole("heading", { name: `${boxAccount} asks to approve as you` })
    ).toBeDefined();
    expect(screen.getByText("key NzbLsXh8uDCc…")).toHaveAttribute("title", boxThumbprint);
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    const approve = screen.getByRole("checkbox", { name: "Approve as you" });
    expect(approve).not.toBeChecked();
    expect(approve).toHaveAccessibleDescription(/Creates and approves no credential/);
    // It mints no credential, so it has no lifetime and no policy.
    expect(screen.queryByText(/ lasts /)).toBeNull();
    expect(screen.queryByText(/Policy/)).toBeNull();
  });
});

test("MLP-23 ticking a box-approve request's approve and pressing Approve sends scopes [approve]", async () => {
  const approve = spyOn(api, "approveCredentialRecord").mockResolvedValue({
    credential_id: null,
    state: "approved",
  });
  try {
    await lookUpBoxApprove(async (user) => {
      await user.click(screen.getByRole("checkbox", { name: "Approve as you" }));
      await user.click(screen.getByRole("button", { name: "Approve" }));
      await waitFor(() =>
        expect(approve).toHaveBeenCalledWith(
          "req-2",
          { code: "ABCD-1234", scopes: ["approve"] },
          keyedAttempt
        )
      );
      await screen.findByText(/^Approved\./);
    });
  } finally {
    approve.mockRestore();
  }
});

test("MLP-24 pressing Approve with a box-approve request's approve unticked sends no scope and shows the broker's refusal", async () => {
  const refusal = 'a box-approve approval requires scopes: ["approve"]';
  const approve = spyOn(api, "approveCredentialRecord").mockRejectedValue(
    new ApiError(400, { code: "SCOPES_REQUIRED", error: refusal })
  );
  try {
    await lookUpBoxApprove(async (user) => {
      await user.click(screen.getByRole("button", { name: "Approve" }));
      expect(await screen.findByRole("alert")).toHaveTextContent(refusal);
      expect(approve).toHaveBeenCalledWith(
        "req-2",
        { code: "ABCD-1234", scopes: [] },
        keyedAttempt
      );
      expect(screen.getByRole("checkbox", { name: "Approve as you" })).not.toBeChecked();
    });
  } finally {
    approve.mockRestore();
  }
});

// A box-approve request is no credential request, so a denial refreshes no list.
test("MLP-25 Deny on a box-approve request posts the code and refreshes no list", async () => {
  const deny = spyOn(api, "denyCredentialRecord").mockResolvedValue({ state: "denied" });
  try {
    await lookUpBoxApprove(async (user, queryClient) => {
      const invalidate = spyOn(queryClient, "invalidateQueries");
      await user.click(screen.getByRole("button", { name: "Deny" }));
      await waitFor(() =>
        expect(deny).toHaveBeenCalledWith("req-2", { code: "ABCD-1234" }, keyedAttempt)
      );
      await screen.findByText(/^denied/i);
      expect(invalidate).not.toHaveBeenCalled();
    });
  } finally {
    deny.mockRestore();
  }
});

// The approval adds approve to a sign-in the box holds, so it names no credential and refreshes
// the sign-ins, not the machine logins.
test("MLP-26 pressing Approve on a box-approve request shows it approved, with no credential line", async () => {
  const approve = spyOn(api, "approveCredentialRecord").mockResolvedValue({
    credential_id: null,
    state: "approved",
  });
  try {
    await lookUpBoxApprove(async (user, queryClient) => {
      const invalidate = spyOn(queryClient, "invalidateQueries");
      await user.click(screen.getByRole("checkbox", { name: "Approve as you" }));
      await user.click(screen.getByRole("button", { name: "Approve" }));
      expect(
        await screen.findByText(
          "Approved. This box sign-in was given approve, which it keeps until the sign-in is revoked in Settings."
        )
      ).toBeInTheDocument();
      expect(screen.queryByText(/^Credential /)).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Deny" })).not.toBeInTheDocument();
      expect(invalidate.mock.calls).toEqual([[{ queryKey: ["signins"] }]]);
    });
  } finally {
    approve.mockRestore();
  }
});

test("MLP-27 a record from a broker that sends no thumbprint draws, with its decision", async () => {
  const user = userEvent.setup();
  const older = pendingRecord();
  // A broker from before box sign-ins sends neither field.
  Reflect.deleteProperty(older, "thumbprint");
  Reflect.deleteProperty(older, "machine_account");
  const lookup = spyOn(api, "lookupMachineCredential").mockResolvedValue(older);
  const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({ credentials: [] });
  try {
    renderPage();
    await lookUpCode(user);
    expect(await screen.findByText("worker-7.example.com")).toBeDefined();
    expect(screen.getByRole("button", { name: "Approve" })).toBeDefined();
  } finally {
    cleanup();
    lookup.mockRestore();
    getMachineLogins.mockRestore();
  }
});
