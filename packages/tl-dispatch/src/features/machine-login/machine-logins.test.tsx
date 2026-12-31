// Upstream's features/credentials/MachineLoginsSection.test.tsx, against the rebuilt list.
// Changed from upstream, MLS-01 to MLS-08: Revoke asks in a dialog, not the browser's confirm. Its
// title is upstream's question; its description names the credential and what the revoke ends.
import { expect, jest, spyOn, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { api } from "@/upstream/api";
import type { ApproverGrantResp, LauncherCredentialResp } from "@/upstream/contract";
import {
  confirmRevoke,
  liveLogins,
  liveLoginsSection,
  machineLogin,
} from "../../../tests/machine-logins";
import { MemoryNavigationProvider } from "../../../tests/navigation";
import { answered } from "../../../tests/network";
import {
  GrantsSection,
  keyedAttempt,
  onFakeClock,
  realClock,
  tick,
  userOnFakeClock,
} from "../../../tests/upstream";
import { MachineLoginPage } from "./machine-login-page";
import { MachineLogins } from "./machine-logins";

/** A row's Revoke, whose name is the row's. */
const revoke = { name: /^Revoke the machine login for / };

/** Presses the row's Revoke and returns the question it opens, once its words are checked. */
async function ask(
  user: UserEvent,
  row: HTMLElement | null,
  title: string,
  description: string,
  button: { name: string | RegExp } = revoke
) {
  if (row === null) throw new Error("no row");
  await user.click(within(row).getByRole("button", button));
  const question = await screen.findByRole("alertdialog", { name: title });
  // The text a reader sees: the test DOM gives a span no display, so the accessible description
  // gains spaces around it that a browser does not draw.
  const described = document.getElementById(question.getAttribute("aria-describedby") ?? "");
  expect(described?.textContent).toBe(description);
  return within(question);
}

const devbox = machineLogin("cred-devbox", "devbox.example.com");
const laptop: LauncherCredentialResp = {
  ...machineLogin("cred-laptop", "laptop.example.com"),
  expires_at: "2026-10-09T08:00:00Z",
  issued_at: "2026-10-02T08:00:00Z",
};
/** A service's login a person approved before services logged in with their own Kubernetes
 *  token, which someone other than the viewer approved: anyone signed in lists and revokes it. */
const daemon: LauncherCredentialResp = {
  approved_by: "bob@example.com",
  credential_id: "cred-daemon",
  dispatch_scopes: null,
  expired: false,
  expires_at: "2026-10-10T09:00:00Z",
  host: "cluster.example.com",
  issued_at: "2026-10-03T09:00:00Z",
  person: null,
  reason: "",
  service: "legion-daemon",
  subject: null,
};
/** The devbox's previous login: expired, but a box it started still renews with its own key. */
const stale: LauncherCredentialResp = {
  approved_by: "ada@example.com",
  credential_id: "cred-stale",
  dispatch_scopes: null,
  expired: true,
  expires_at: "2026-10-03T11:00:00Z",
  host: "devbox.example.com",
  issued_at: "2026-09-26T11:00:00Z",
  person: null,
  reason: "",
  service: null,
  subject: null,
};
/** A person's pod login: the token login of a pod whose Kubernetes account the broker's
 *  BROKER_POD_OPERATORS maps to ada, the viewer. The broker sets its service, the login service
 *  the account logs in as, and its subject, and names ada as its person. Only ada's list holds it,
 *  and only she may revoke it. */
const adaPod: LauncherCredentialResp = {
  approved_by: "",
  credential_id: "cred-ada-pod",
  dispatch_scopes: null,
  expired: false,
  expires_at: "2026-10-03T13:00:00Z",
  host: "people/ada",
  issued_at: "2026-10-03T12:00:00Z",
  person: "ada@example.com",
  reason: "",
  service: "person-ada",
  subject: "system:serviceaccount:people:ada",
};
/** A pod in a role's namespace, whose owner label names ada: it acts for her too. */
const adaRolePod: LauncherCredentialResp = {
  ...adaPod,
  credential_id: "cred-ada-role-pod",
  host: "engineering/agent-session",
  service: "person",
  subject: "system:serviceaccount:engineering:agent-session",
};

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryNavigationProvider path="/credentials/machine">
      <QueryClientProvider client={queryClient}>
        <MachineLoginPage />
      </QueryClientProvider>
    </MemoryNavigationProvider>
  );
}

test("MLS-01 an expired login whose sessions still run is listed and marked so, and Revoke ends it", async () => {
  const user = userEvent.setup();
  let live = [devbox, stale];
  const getMachineLogins = spyOn(api, "getMachineLogins").mockImplementation(async () => ({
    credentials: live,
  }));
  const revokeMachineLogin = spyOn(api, "revokeMachineLogin").mockImplementation(async (id) => {
    live = live.filter((login) => login.credential_id !== id);
  });

  try {
    renderPage();
    const section = await liveLoginsSection();
    const marked = await section.findByText("expired, sessions still running");
    const staleRow = marked.closest("tr") as HTMLElement;
    expect(within(staleRow).getByText("devbox.example.com")).toBeDefined();
    expect(section.getAllByText("expired, sessions still running")).toHaveLength(1);

    await user.click(within(staleRow).getByRole("button", revoke));
    await confirmRevoke(user);
    await waitFor(() =>
      expect(revokeMachineLogin).toHaveBeenCalledWith("cred-stale", keyedAttempt)
    );
    await waitFor(() =>
      expect(section.queryByText("expired, sessions still running")).not.toBeInTheDocument()
    );
    expect(section.getByText("devbox.example.com")).toBeDefined();
  } finally {
    cleanup();
    getMachineLogins.mockRestore();
    revokeMachineLogin.mockRestore();
  }
});

// A machine login's revoke ends every session it enrolled and with them their grants, so a page
// showing Live grants beside the machine logins drops those grants without a reload.
test("MLS-02 revoking a machine login refreshes Live grants", async () => {
  const user = userEvent.setup();
  let logins = [devbox];
  const grant: ApproverGrantResp = {
    approver: null,
    created_at: "2026-10-03T12:05:00Z",
    decided_by: null,
    enrollment: { kind: "session", operator: "ada@example.com", runtime_id: "box-1", slot: null },
    expires_at: "2026-10-03T13:05:00Z",
    grant_id: "grant-1",
    granted: "automatic",
    names: ["WORKER_TOKEN"],
    record_id: null,
  };
  let grants = [grant];
  const getMachineLogins = spyOn(api, "getMachineLogins").mockImplementation(async () => ({
    credentials: logins,
  }));
  const getCredentialGrants = spyOn(api, "getCredentialGrants").mockImplementation(async () => ({
    grants,
  }));
  const revokeMachineLogin = spyOn(api, "revokeMachineLogin").mockImplementation(async () => {
    logins = [];
    grants = [];
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  try {
    render(
      <QueryClientProvider client={queryClient}>
        <MachineLogins />
        <GrantsSection />
      </QueryClientProvider>
    );
    const liveGrants = within(await screen.findByRole("region", { name: "Live grants" }));
    expect(await liveGrants.findByText("WORKER_TOKEN")).toBeDefined();
    const section = within(screen.getByRole("region", liveLogins));

    await user.click(await section.findByRole("button", revoke));
    await confirmRevoke(user);
    await waitFor(() =>
      expect(revokeMachineLogin).toHaveBeenCalledWith("cred-devbox", keyedAttempt)
    );
    expect(await liveGrants.findByText("No live grants.")).toBeDefined();
    expect(liveGrants.queryByText("WORKER_TOKEN")).not.toBeInTheDocument();
  } finally {
    cleanup();
    getMachineLogins.mockRestore();
    getCredentialGrants.mockRestore();
    revokeMachineLogin.mockRestore();
  }
});

// Changed from upstream, MLS-03 to MLS-07: Revoke's name, its question and the refusal line also
// name the login's credential id, so each row's Revoke has its own accessible name.
test("MLS-03 the machine-login page lists the viewer's machine logins, and Revoke ends the one confirmed", async () => {
  jest.useFakeTimers();
  const user = userOnFakeClock();
  let live = [devbox, laptop];
  const getMachineLogins = spyOn(api, "getMachineLogins").mockImplementation(async () => ({
    credentials: live,
  }));
  // Held, and given inside `act` after the press, as docs/testing.md ("The act rule of a Dispatch
  // unit test") says.
  const revokeAnswer = Promise.withResolvers<void>();
  const revokeMachineLogin = spyOn(api, "revokeMachineLogin").mockImplementation(async (id) => {
    await revokeAnswer.promise;
    live = live.filter((login) => login.credential_id !== id);
  });

  try {
    renderPage();
    const section = await liveLoginsSection();
    const devboxRow = (await section.findByText("devbox.example.com")).closest("tr");
    expect(devboxRow).not.toBeNull();
    expect(section.getByText("laptop.example.com")).toBeDefined();

    const question = await ask(
      user,
      devboxRow,
      "Revoke the machine login for devbox.example.com?",
      "Every agent session it started loses its secrets at once, and the machine needs a new login. This revokes credential cred-devbox."
    );
    // Focus starts on Cancel, the answer that changes nothing.
    await waitFor(() => expect(question.getByRole("button", { name: "Cancel" })).toHaveFocus());
    await user.click(question.getByRole("button", { name: "Cancel" }));
    // A mutation calls its function a few microtasks after the click; a timer runs after them all.
    await tick(0);
    expect(revokeMachineLogin).not.toHaveBeenCalled();

    await user.click(within(devboxRow as HTMLElement).getByRole("button", revoke));
    await confirmRevoke(user);
    await waitFor(() =>
      expect(revokeMachineLogin).toHaveBeenCalledWith("cred-devbox", keyedAttempt)
    );
    await act(async () => {
      revokeAnswer.resolve();
    });
    await waitFor(() => expect(section.queryByText("devbox.example.com")).not.toBeInTheDocument());
    expect(section.getByText("laptop.example.com")).toBeDefined();
    expect(revokeMachineLogin).toHaveBeenCalledTimes(1);
  } finally {
    realClock();
    cleanup();
    getMachineLogins.mockRestore();
    revokeMachineLogin.mockRestore();
  }
});

test("MLS-04 a service's login someone else approved is listed by its service and its approver, and its Revoke says its pods end", async () => {
  const user = userEvent.setup();
  let live = [daemon, devbox];
  const getMachineLogins = spyOn(api, "getMachineLogins").mockImplementation(async () => ({
    credentials: live,
  }));
  const revokeMachineLogin = spyOn(api, "revokeMachineLogin").mockImplementation(async (id) => {
    live = live.filter((login) => login.credential_id !== id);
  });

  try {
    renderPage();
    const section = await liveLoginsSection();
    const daemonRow = (await section.findByText("legion-daemon on cluster.example.com")).closest(
      "tr"
    );
    expect(daemonRow).not.toBeNull();
    expect(within(daemonRow as HTMLElement).getByText("bob@example.com")).toBeDefined();
    const devboxRow = section.getByText("devbox.example.com").closest("tr");
    expect(within(devboxRow as HTMLElement).getByText("ada@example.com")).toBeDefined();

    await ask(
      user,
      daemonRow,
      "Revoke the machine login for legion-daemon on cluster.example.com?",
      "Every session it started, its worker pods included, ends at once. This revokes credential cred-daemon."
    );
    await confirmRevoke(user);
    await waitFor(() =>
      expect(revokeMachineLogin).toHaveBeenCalledWith("cred-daemon", keyedAttempt)
    );
    await waitFor(() =>
      expect(section.queryByText("legion-daemon on cluster.example.com")).not.toBeInTheDocument()
    );
    expect(section.getByText("devbox.example.com")).toBeDefined();
  } finally {
    cleanup();
    getMachineLogins.mockRestore();
    revokeMachineLogin.mockRestore();
  }
});

// A broker older than token logins sends no `subject` and no `person` at all, so while Dispatch
// deploys first, a service's login a person approved is shown with its approver and its plain
// Revoke, never as a token login of `undefined`.
test("MLS-05 a service's login from a broker that sends no subject is shown as one a person approved", async () => {
  const user = userEvent.setup();
  // The route table declares `subject` and `person` on every machine login, because the broker
  // Dispatch relays today sends both; a broker older than the fields sends no such keys at all,
  // which is what this row is, so the keys are dropped from the value rather than set to anything.
  const fromOlderBroker: LauncherCredentialResp = { ...daemon };
  Reflect.deleteProperty(fromOlderBroker, "subject");
  Reflect.deleteProperty(fromOlderBroker, "person");
  const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({
    credentials: [fromOlderBroker],
  });

  try {
    renderPage();
    const section = await liveLoginsSection();
    const row = (await section.findByText("legion-daemon on cluster.example.com")).closest("tr");
    expect(within(row as HTMLElement).getByText("bob@example.com")).toBeDefined();
    expect(section.queryByText(/undefined/)).not.toBeInTheDocument();
    await ask(
      user,
      row,
      "Revoke the machine login for legion-daemon on cluster.example.com?",
      "Every session it started, its worker pods included, ends at once. This revokes credential cred-daemon."
    );
  } finally {
    cleanup();
    getMachineLogins.mockRestore();
  }
});

test("MLS-06 a service's token login names its ServiceAccount, and its Revoke says what logs in again", async () => {
  const user = userEvent.setup();
  const tokenLogin: LauncherCredentialResp = {
    ...daemon,
    approved_by: "",
    credential_id: "cred-token",
    host: "legion-system/legion-daemon-legion",
    subject: "system:serviceaccount:legion-system:legion-daemon-legion",
  };
  const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({
    credentials: [tokenLogin],
  });
  const revokeMachineLogin = spyOn(api, "revokeMachineLogin").mockResolvedValue(undefined);

  try {
    renderPage();
    const section = await liveLoginsSection();
    const row = (
      await section.findByText("legion-daemon on legion-system/legion-daemon-legion")
    ).closest("tr");
    expect(
      within(row as HTMLElement).getByText(
        "No one: system:serviceaccount:legion-system:legion-daemon-legion"
      )
    ).toBeDefined();
    await ask(
      user,
      row,
      "Revoke the machine login for legion-daemon on legion-system/legion-daemon-legion?",
      "Every session it started, its worker pods included, ends at once, and a running pod stays without secrets until it is replaced; legion-daemon logs in again with its Kubernetes token, for the pods it launches next, unless system:serviceaccount:legion-system:legion-daemon-legion is removed from the broker's BROKER_SERVICE_LOGINS. This revokes credential cred-token."
    );
    expect(revokeMachineLogin).not.toHaveBeenCalled();
  } finally {
    cleanup();
    getMachineLogins.mockRestore();
    revokeMachineLogin.mockRestore();
  }
});

// A person's pod login carries a service and a subject, as a service's token login does, and
// its person besides: the viewer, whose list alone holds it and who alone may revoke it. So it
// reads as the viewer's own pod, and never as a service's login that anyone signed in may
// revoke, while a service's token login beside it still reads as the service's.
test("MLS-07 a person's pod login reads as the viewer's own pod, and its Revoke says the pod logs in again", async () => {
  const user = userEvent.setup();
  const serviceToken: LauncherCredentialResp = {
    ...daemon,
    approved_by: "",
    credential_id: "cred-token",
    host: "legion-system/legion-daemon-legion",
    subject: "system:serviceaccount:legion-system:legion-daemon-legion",
  };
  const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({
    credentials: [adaPod, adaRolePod, serviceToken],
  });
  const revokeMachineLogin = spyOn(api, "revokeMachineLogin").mockResolvedValue(undefined);

  try {
    renderPage();
    const section = await liveLoginsSection();
    for (const pod of [adaPod, adaRolePod]) {
      const podRow = (await section.findByText(`${pod.host} (your pod)`)).closest("tr");
      const question = await ask(
        user,
        podRow,
        `Revoke the machine login for ${pod.host} (your pod)?`,
        `Every session it started ends at once. The pod logs in again with its token, under a new login, while the broker still lets it act for you, and that new login is yours. This revokes credential ${pod.credential_id}.`
      );
      await user.click(question.getByRole("button", { name: "Cancel" }));
      await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
      expect(
        within(podRow as HTMLElement).getByText(`No one: your pod's token login, as ${pod.subject}`)
      ).toBeDefined();
    }
    expect(section.queryByText(/BROKER_POD_OPERATORS/)).not.toBeInTheDocument();
    expect(section.queryByText(/person-ada/)).not.toBeInTheDocument();
    const serviceRow = section
      .getByText("legion-daemon on legion-system/legion-daemon-legion")
      .closest("tr") as HTMLElement;
    expect(
      within(serviceRow).getByText(
        "No one: system:serviceaccount:legion-system:legion-daemon-legion"
      )
    ).toBeDefined();
    expect(revokeMachineLogin).not.toHaveBeenCalled();
  } finally {
    cleanup();
    getMachineLogins.mockRestore();
    revokeMachineLogin.mockRestore();
  }
});

// Two logins of one service from machines reporting one host name read alike but for their
// credential ids, which every enrollment a login made names: each row shows its own, and Revoke on
// the row a credential id picks ends that login and no other.
test("MLS-08 two logins of one service on one host are told apart by their credential ids, and Revoke ends the one picked by its id", async () => {
  const user = userEvent.setup();
  const copy: LauncherCredentialResp = {
    ...daemon,
    approved_by: "mallory@example.com",
    credential_id: "cred-copy",
    issued_at: "2026-10-03T10:00:00Z",
  };
  let live = [daemon, copy];
  const getMachineLogins = spyOn(api, "getMachineLogins").mockImplementation(async () => ({
    credentials: live,
  }));
  const revokeMachineLogin = spyOn(api, "revokeMachineLogin").mockImplementation(async (id) => {
    live = live.filter((login) => login.credential_id !== id);
  });

  try {
    renderPage();
    const section = await liveLoginsSection();
    expect(await section.findAllByText("legion-daemon on cluster.example.com")).toHaveLength(2);
    const copyRow = section.getByText("cred-copy").closest("tr") as HTMLElement;
    expect(within(copyRow).getByText("mallory@example.com")).toBeDefined();
    const daemonRow = section.getByText("cred-daemon").closest("tr") as HTMLElement;
    expect(within(daemonRow).getByText("bob@example.com")).toBeDefined();

    // Each Revoke, and the question it asks, names its own credential.
    const name = "the machine login for legion-daemon on cluster.example.com, credential";
    expect(section.getByRole("button", { name: `Revoke ${name} cred-daemon` })).toBeDefined();
    await ask(
      user,
      copyRow,
      "Revoke the machine login for legion-daemon on cluster.example.com?",
      "Every session it started, its worker pods included, ends at once. This revokes credential cred-copy."
    );
    await confirmRevoke(user);
    await waitFor(() => expect(revokeMachineLogin).toHaveBeenCalledWith("cred-copy", keyedAttempt));
    await waitFor(() => expect(section.queryByText("cred-copy")).not.toBeInTheDocument());
    expect(section.getByText("cred-daemon")).toBeDefined();
    expect(revokeMachineLogin).toHaveBeenCalledTimes(1);
  } finally {
    cleanup();
    getMachineLogins.mockRestore();
    revokeMachineLogin.mockRestore();
  }
});

test("MLS-09 a machine login approved on the page joins the list", async () => {
  const user = userEvent.setup();
  let live: LauncherCredentialResp[] = [];
  const getMachineLogins = spyOn(api, "getMachineLogins").mockImplementation(async () => ({
    credentials: live,
  }));
  const lookupMachineCredential = spyOn(api, "lookupMachineCredential").mockResolvedValue({
    approver: "ada@example.com",
    decided: null,
    dispatch_scopes: null,
    enrollment: null,
    expires_at: "2026-10-03T12:15:00Z",
    identifiers: ["devbox.example.com"],
    kind: "launcher_credential",
    lifetime_seconds: 604800,
    machine_account: null,
    reason: "",
    record_id: "req-1",
    requested_at: "2026-10-03T12:00:00Z",
    rules_version: "v1",
    service: null,
    session: { enrollment: null, request: null },
    state: "pending",
    thumbprint: null,
  });
  const approveCredentialRecord = spyOn(api, "approveCredentialRecord").mockImplementation(
    async () => {
      live = [devbox];
      return { credential_id: "cred-devbox", state: "approved" };
    }
  );

  try {
    renderPage();
    const section = await liveLoginsSection();
    expect(await section.findByText("No live machine logins.")).toBeDefined();

    await user.click(screen.getByLabelText("Code shown on the machine"));
    await user.paste("abcd1234");
    await user.click(screen.getByRole("button", { name: "Look up" }));
    await user.click(await screen.findByRole("button", { name: "Approve" }));

    await waitFor(() => expect(approveCredentialRecord).toHaveBeenCalledTimes(1));
    expect(await section.findByText("devbox.example.com")).toBeDefined();
  } finally {
    cleanup();
    getMachineLogins.mockRestore();
    lookupMachineCredential.mockRestore();
    approveCredentialRecord.mockRestore();
  }
});

test("MLS-10 a cut name or approver is a button Tab reaches, whose tooltip shows it in full; an uncut one is plain text", async () => {
  const getMachineLogins = spyOn(api, "getMachineLogins").mockImplementation(async () => ({
    credentials: [adaPod, devbox],
  }));
  const sentence = "No one: your pod's token login, as system:serviceaccount:people:ada";
  // happy-dom lays nothing out; a name reads as cut while these stand.
  // TruncatedText measures its span.
  const span = HTMLSpanElement.prototype;
  const cutNames = () => {
    Object.defineProperty(span, "scrollWidth", { configurable: true, get: () => 200 });
    Object.defineProperty(span, "clientWidth", { configurable: true, get: () => 100 });
  };

  try {
    const { unmount } = renderPage();
    expect(await screen.findByText("devbox.example.com")).toBeDefined();
    expect(screen.queryByRole("button", { name: "devbox.example.com" })).toBeNull();
    expect(screen.queryByRole("button", { name: sentence })).toBeNull();
    unmount();

    cutNames();
    renderPage();
    const name = await screen.findByRole("button", { name: "devbox.example.com" });
    expect(screen.getByRole("button", { name: sentence })).toBeDefined();
    const user = userEvent.setup();
    for (let presses = 0; presses < 20 && document.activeElement !== name; presses += 1) {
      await user.tab();
    }
    expect(name).toHaveFocus();
    await waitFor(() => expect(screen.getAllByText("devbox.example.com")).toHaveLength(2));
  } finally {
    cleanup();
    Reflect.deleteProperty(span, "scrollWidth");
    Reflect.deleteProperty(span, "clientWidth");
    getMachineLogins.mockRestore();
  }
});

// A sign-in's approved scopes name it in the list: a scope this build knows by its Settings words,
// one it does not know as the word itself, and a sign-in that holds none as holding no scope.
test("MLS-11 a Dispatch sign-in is marked with its approved scopes, an unknown one as its word", async () => {
  const signIns: LauncherCredentialResp[] = [
    { ...devbox, credential_id: "cred-dispatch", dispatch_scopes: ["person"] },
    { ...laptop, credential_id: "cred-newer", dispatch_scopes: ["person", "triage"] },
    { ...daemon, credential_id: "cred-none", dispatch_scopes: [], service: null },
  ];
  const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({
    credentials: signIns,
  });

  try {
    renderPage();
    const section = await liveLoginsSection();
    const row = (await section.findByText("Dispatch sign-in: Act as you")).closest("tr");
    expect(within(row as HTMLElement).getByText("devbox.example.com")).toBeDefined();
    const newer = section.getByText("Dispatch sign-in: Act as you, triage").closest("tr");
    expect(within(newer as HTMLElement).getByText("laptop.example.com")).toBeDefined();
    const none = section.getByText("Dispatch sign-in: no scope").closest("tr");
    expect(within(none as HTMLElement).getByText("cluster.example.com")).toBeDefined();
  } finally {
    cleanup();
    getMachineLogins.mockRestore();
  }
});

// The list's own words keep who may revoke which login, how a pod comes to be logged in as the
// viewer, and that a revoked login's sessions lose their secrets, beside what a sign-in is.
test("MLS-12 the list says who may revoke a login and what a revoke ends, beside what a sign-in is", async () => {
  const user = userEvent.setup();
  const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({
    credentials: [devbox],
  });

  try {
    renderPage();
    const section = await liveLoginsSection();
    await user.click(section.getByRole("button", { name: "How machine logins work" }));
    for (const words of [
      "A pod logs in as you when the broker lets it act for you: the broker maps the pod's Kubernetes account to you, or the pod runs in the namespace of a role you hold and its owner label names you.",
      "Only you may revoke the logins of your machines and your pods, and your Dispatch sign-ins.",
      "Anyone signed in may revoke a service's login.",
      "every session it started loses its secrets.",
      "A Dispatch sign-in writes in Dispatch and works on Envoy as its own session within your projects",
    ]) {
      expect(
        section.getByText(
          (_, node) => node?.tagName === "P" && (node.textContent ?? "").includes(words)
        ),
        words
      ).toBeDefined();
    }
  } finally {
    cleanup();
    getMachineLogins.mockRestore();
  }
});

// A sign-in's reason tells it from another sign-in of the same host, and its Revoke asks about the
// sign-in, not a machine login.
test("MLS-13 a Dispatch sign-in's row names its reason, and its Revoke asks about the sign-in", async () => {
  const user = userEvent.setup();
  const signIn: LauncherCredentialResp = {
    ...devbox,
    credential_id: "cred-dispatch",
    dispatch_scopes: ["person"],
    reason: "the release tool",
  };
  const getMachineLogins = spyOn(api, "getMachineLogins").mockResolvedValue({
    credentials: [signIn],
  });
  const revokeMachineLogin = spyOn(api, "revokeMachineLogin").mockResolvedValue(undefined);

  try {
    renderPage();
    const section = await liveLoginsSection();
    const row = (await section.findByText("the release tool")).closest("tr") as HTMLElement;
    expect(within(row).getByText("Dispatch sign-in: Act as you")).toBeDefined();
    const question = await ask(
      user,
      row,
      "Revoke the Dispatch sign-in for devbox.example.com?",
      "It ends at once, and the session or tool needs a new approval. This revokes credential cred-dispatch.",
      { name: "Revoke the Dispatch sign-in for devbox.example.com, credential cred-dispatch" }
    );
    await user.click(question.getByRole("button", { name: "Cancel" }));
    expect(revokeMachineLogin).not.toHaveBeenCalled();
  } finally {
    cleanup();
    getMachineLogins.mockRestore();
    revokeMachineLogin.mockRestore();
  }
});

test("MLS-14 a list still loading shows still skeleton rows after 200 ms, and keeps them through the hold once shown", async () => {
  const answer = Promise.withResolvers<{ credentials: LauncherCredentialResp[] }>();
  const getMachineLogins = spyOn(api, "getMachineLogins").mockReturnValue(answer.promise);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  try {
    await onFakeClock(async () => {
      render(
        <QueryClientProvider client={queryClient}>
          <MachineLogins />
        </QueryClientProvider>
      );
      const section = within(screen.getByRole("region", liveLogins));
      // The live region is there before its text, so a screen reader reads the text when it comes.
      const status = section.getByRole("status");
      expect(status.textContent).toBe("");
      await tick(150);
      expect(section.queryByRole("table")).toBeNull();
      expect(status.textContent).toBe("");

      await tick(100);
      expect(status).toHaveTextContent("Loading machine logins");
      const table = section.getByRole("table");
      expect(table).toHaveAttribute("aria-busy", "true");
      // A skeleton row has a loaded row's cells: a bar under each heading, and a Revoke no one
      // sees or reaches, so it is as tall as a one-line loaded row at every width.
      const rows = within(table).getAllByRole("row").slice(1);
      expect(rows).toHaveLength(3);
      for (const row of rows) {
        const cells = [...row.querySelectorAll("td")];
        // The Machine and Approved by cells take a loaded row's fixed quarter.
        expect(cells[0]).toHaveClass("w-1/4", "max-w-0");
        expect(cells[2]).toHaveClass("w-1/4", "max-w-0");
        expect(cells.map((cell) => cell.querySelectorAll('[data-slot="skeleton"]').length)).toEqual(
          [1, 1, 1, 1, 1, 0]
        );
        const hidden = cells.at(-1)?.querySelector("button");
        expect(hidden).toHaveTextContent("Revoke");
        expect(hidden).toHaveAttribute("aria-hidden", "true");
        expect(hidden).toHaveAttribute("tabindex", "-1");
        expect(hidden).toHaveClass("invisible");
      }

      answer.resolve({ credentials: [devbox] });
      await tick(200);
      expect(section.queryByText("devbox.example.com")).toBeNull();
      expect(section.getByRole("table")).toHaveAttribute("aria-busy", "true");

      await tick(100);
      expect(section.getByText("devbox.example.com")).toBeDefined();
      expect(section.getByRole("table")).toHaveAttribute("aria-busy", "false");
      expect(status.textContent).toBe("");
      expect(section.getByRole("status")).toBe(status);
    });
  } finally {
    cleanup();
    queryClient.clear();
    getMachineLogins.mockRestore();
  }
});

for (const [id, status, line] of [
  ["MLS-15", 404, "Could not find machine logins."],
  ["MLS-16", 403, "You cannot see machine logins."],
] as const) {
  test(`${id} a machine logins read the server answers with a ${status} says so with no Retry`, async () => {
    const getMachineLogins = spyOn(api, "getMachineLogins").mockRejectedValue(answered(status));
    try {
      renderPage();
      const section = await liveLoginsSection();
      const alert = await section.findByRole("alert");
      expect(alert.textContent).toBe(line);
      expect(within(alert).queryByRole("button", { name: "Retry" })).toBeNull();
    } finally {
      cleanup();
      getMachineLogins.mockRestore();
    }
  });
}
