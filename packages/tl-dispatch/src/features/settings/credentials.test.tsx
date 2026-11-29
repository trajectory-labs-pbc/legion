// Upstream's tests of Settings' Live grants and Sign-ins (SettingsPage, GrantsSection and
// RevocableList), against the rebuilt sections. Changed from upstream: each Revoke is named for its
// row, a sign-in's Revoke asks in a dialog rather than the browser's confirm, the pressed Revoke
// shows its revoke is out, a refusal shows under its row, and a revoked row hands the focus on.
import { afterEach, describe, expect, jest, spyOn, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import type { ApproverGrantResp, PersonSignInResp } from "@/data/settings";
import { ApiError, api, NetworkError } from "@/upstream/api";
import { stoppedWriteNote } from "@/upstream/writes";
import {
  keyedAttempt,
  realClock,
  stopTheLateWrite,
  tick,
  userOnFakeClock,
} from "../../../tests/upstream";
import { GrantsSection, SignInsSection } from "./credentials";

const grant = (overrides: Partial<ApproverGrantResp> = {}): ApproverGrantResp => ({
  approver: "ada@example.com",
  created_at: "2026-09-30T00:00:00Z",
  decided_by: "ada@example.com",
  enrollment: { kind: "session", operator: "ada@example.com", runtime_id: "box-1", slot: null },
  expires_at: "2026-09-30T01:00:00Z",
  grant_id: "grant-1",
  granted: "approval",
  names: ["DEEL_API_KEY"],
  record_id: "rec-1",
  ...overrides,
});

const signIn = (overrides: Partial<PersonSignInResp> = {}): PersonSignInResp => ({
  created_at: "2026-09-30T00:00:00Z",
  last_used_at: "2026-09-30T02:00:00Z",
  machine: "devbox.example.com",
  signin_id: "signin-1",
  thumbprint: "NzbLsXh8uDCcd-6MNwXF4W_7noWXFZAfHkxZsRGC9Xs",
  ...overrides,
});

function renderIn(section: ReactNode): QueryClient {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={queryClient}>{section}</QueryClientProvider>);
  return queryClient;
}

const rowOf = (element: HTMLElement) => element.closest("tr") as HTMLElement;

afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});

describe("Live grants", () => {
  const grantsAre = (grants: ApproverGrantResp[]) =>
    spyOn(api, "getCredentialGrants").mockResolvedValue({ grants });

  test("lists the live grants, and Revoke is one plain POST", async () => {
    const user = userEvent.setup();
    grantsAre([grant()]);
    const revoke = spyOn(api, "revokeCredentialGrant").mockResolvedValue(undefined);
    renderIn(<GrantsSection />);
    const section = within(await screen.findByRole("region", { name: "Live grants" }));
    expect(await section.findByText("DEEL_API_KEY")).toBeDefined();
    await user.click(
      section.getByRole("button", {
        name: "Revoke the grant of DEEL_API_KEY to session · box-1 · ada@example.com",
      })
    );
    await waitFor(() => expect(revoke).toHaveBeenCalledTimes(1));
    expect(revoke).toHaveBeenCalledWith("grant-1", keyedAttempt);
  });

  test("names how each grant was granted: automatically, by the judge, or by whom", async () => {
    grantsAre([
      grant({ approver: "mallory@example.com", decided_by: "mallory@example.com" }),
      grant({
        approver: null,
        decided_by: null,
        grant_id: "grant-2",
        granted: "automatic",
        names: ["GWS_READ_TOKEN"],
      }),
      grant({ decided_by: "judge:model-a", grant_id: "grant-3", names: ["BILLING_KEY"] }),
    ]);
    renderIn(<GrantsSection />);
    expect(await screen.findByRole("columnheader", { name: "Granted" })).toBeDefined();
    expect(screen.getByRole("cell", { name: "Approved by mallory@example.com" })).toBeDefined();
    expect(screen.getByRole("cell", { name: "Automatically" })).toBeDefined();
    const judged = rowOf(screen.getByText("BILLING_KEY"));
    expect(within(judged).getByText("Approved by judge:model-a")).toBeDefined();
    expect(within(judged).queryByText("Approved by ada@example.com")).toBeNull();
    expect(screen.getAllByRole("button", { name: /^Revoke / })).toHaveLength(3);
  });

  test("two grants on one pod read apart by their slots", async () => {
    const pod = (grantId: string, slot: string | null) =>
      grant({
        enrollment: { kind: "pod", operator: "", runtime_id: "3f9c-pod-uid", slot },
        grant_id: grantId,
      });
    grantsAre([
      pod("grant-1", "implementer-g1"),
      pod("grant-2", "reviewer-g1"),
      pod("grant-3", null),
    ]);
    renderIn(<GrantsSection />);
    expect(await screen.findByRole("cell", { name: /slot implementer-g1/ })).toBeDefined();
    expect(screen.getByRole("cell", { name: /slot reviewer-g1/ })).toBeDefined();
    expect(screen.getAllByRole("cell", { name: "pod · 3f9c-pod-uid · —" })).toHaveLength(1);
  });

  test("a grant with no expiry says it ends when its session ends", async () => {
    grantsAre([grant({ expires_at: null }), grant({ grant_id: "grant-2", names: ["GWS"] })]);
    renderIn(<GrantsSection />);
    expect(await screen.findByRole("cell", { name: "When the session ends" })).toBeDefined();
    // Two Created times and the one grant's Expires time.
    expect(document.querySelectorAll("time")).toHaveLength(3);
  });

  test("a grant with no approver and no operator is read-only, and the viewer's own still revokes", async () => {
    grantsAre([
      grant({ names: ["WORKER_TOKEN"] }),
      grant({
        approver: null,
        decided_by: null,
        enrollment: { kind: "pod", operator: "", runtime_id: "pod-9", slot: null },
        grant_id: "grant-2",
        granted: "automatic",
        names: ["SHARED_TOKEN"],
      }),
    ]);
    renderIn(<GrantsSection />);
    const nobodys = rowOf(await screen.findByText("SHARED_TOKEN"));
    expect(within(nobodys).queryByRole("button")).toBeNull();
    expect(within(nobodys).getByText("Ends with its machine login")).toBeDefined();
    const operated = rowOf(screen.getByText("WORKER_TOKEN"));
    expect(within(operated).getByRole("button", { name: /^Revoke / })).toBeDefined();
    expect(screen.getAllByRole("button", { name: /^Revoke / })).toHaveLength(1);
  });
});

describe("Sign-ins", () => {
  test("names each machine and its key, and Revoke asks before it ends the sign-in", async () => {
    const user = userEvent.setup();
    spyOn(api, "getSignIns").mockResolvedValue({ signins: [signIn()] });
    const revoke = spyOn(api, "revokeSignIn").mockResolvedValue(undefined);
    renderIn(<SignInsSection />);
    const key = await screen.findByText("key NzbLsXh8uDCc…");
    expect(key.getAttribute("title")).toBe("NzbLsXh8uDCcd-6MNwXF4W_7noWXFZAfHkxZsRGC9Xs");
    await user.click(
      screen.getByRole("button", { name: "Revoke your sign-in on devbox.example.com" })
    );
    const question = await screen.findByRole("alertdialog", {
      name: "Revoke your sign-in on devbox.example.com?",
    });
    expect(question).toHaveAccessibleDescription(
      "Every agent session running there loses Dispatch and its secrets at once, and the machine needs you to run `agent-secrets login` again."
    );
    expect(revoke).not.toHaveBeenCalled();
    await user.click(within(question).getByRole("button", { name: "Revoke" }));
    await waitFor(() => expect(revoke).toHaveBeenCalledWith("signin-1", keyedAttempt));
  });
});

/** One rebuilt section, with two listed rows; `clearList` and `dropRow` change what the next list
 *  read answers. */
interface Section {
  heading: string;
  /** The list as a failure names it. */
  noun: string;
  empty: string;
  /** The first row as its revoke's sentences name it. */
  name: string;
  /** The second row's name. */
  otherName: string;
  rowId: string;
  asks: boolean;
  section: () => ReactNode;
  stub: (revoke: (id: string) => Promise<void>) => {
    clearList: () => void;
    dropRow: (id: string) => void;
    /** The next list read fails. */
    failList: () => void;
    revokeCalls: () => unknown[][];
  };
}

const down = () => new ApiError(500, { code: "BROKER_DOWN", error: "broker down" });

const SECTIONS: Section[] = [
  {
    heading: "Live grants",
    noun: "grants",
    empty: "No live grants.",
    name: "the grant of DEEL_API_KEY to session · box-1 · ada@example.com",
    otherName: "the grant of GWS to session · box-2 · ada@example.com",
    rowId: "grant-1",
    asks: false,
    section: () => <GrantsSection />,
    stub: (revoke) => {
      let grants = [
        grant(),
        grant({
          enrollment: {
            kind: "session",
            operator: "ada@example.com",
            runtime_id: "box-2",
            slot: null,
          },
          grant_id: "grant-2",
          names: ["GWS"],
        }),
      ];
      const list = spyOn(api, "getCredentialGrants").mockImplementation(async () => ({ grants }));
      const spy = spyOn(api, "revokeCredentialGrant").mockImplementation(revoke);
      return {
        clearList: () => {
          grants = [];
        },
        dropRow: (id) => {
          grants = grants.filter((row) => row.grant_id !== id);
        },
        failList: () => list.mockRejectedValueOnce(down()),
        revokeCalls: () => spy.mock.calls,
      };
    },
  },
  {
    heading: "Sign-ins",
    noun: "sign-ins",
    empty: "No sign-ins.",
    name: "your sign-in on devbox.example.com",
    otherName: "your sign-in on laptop.example.com",
    rowId: "signin-1",
    asks: true,
    section: () => <SignInsSection />,
    stub: (revoke) => {
      let signins = [signIn(), signIn({ machine: "laptop.example.com", signin_id: "signin-2" })];
      const list = spyOn(api, "getSignIns").mockImplementation(async () => ({ signins }));
      const spy = spyOn(api, "revokeSignIn").mockImplementation(revoke);
      return {
        clearList: () => {
          signins = [];
        },
        dropRow: (id) => {
          signins = signins.filter((row) => row.signin_id !== id);
        },
        failList: () => list.mockRejectedValueOnce(down()),
        revokeCalls: () => spy.mock.calls,
      };
    },
  },
];

const refusal = "only the approver may revoke it";

for (const section of SECTIONS) {
  const revoke = { name: `Revoke ${section.name}` };
  const other = { name: `Revoke ${section.otherName}` };
  /** Presses `button`, and the question's Revoke when the section asks. */
  const press = async (user: UserEvent, button: HTMLElement) => {
    await user.click(button);
    if (section.asks) {
      await user.click(
        within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Revoke" })
      );
    }
  };

  describe(section.heading, () => {
    test("the pressed Revoke shows its revoke is out; the other rows wait", async () => {
      const user = userEvent.setup();
      const out = Promise.withResolvers<void>();
      const stubs = section.stub(() => out.promise);
      renderIn(section.section());
      const button = await screen.findByRole("button", revoke);
      await press(user, button);
      await waitFor(() => expect(stubs.revokeCalls()).toEqual([[section.rowId, keyedAttempt]]));
      expect(button).toHaveAttribute("aria-busy", "true");
      const waiting = screen.getByRole("button", other);
      expect(waiting).toBeDisabled();
      out.resolve();
      await waitFor(() => expect(waiting).toBeEnabled());
    });

    test("a double press sends one revoke", async () => {
      jest.useFakeTimers();
      const out = Promise.withResolvers<void>();
      const stubs = section.stub(() => out.promise);
      try {
        renderIn(section.section());
        let target = await screen.findByRole("button", revoke);
        if (section.asks) {
          act(() => {
            fireEvent.click(target);
          });
          target = within(await screen.findByRole("alertdialog")).getByRole("button", {
            name: "Revoke",
          });
        }
        act(() => {
          // Two presses in one task, before React re-renders.
          fireEvent.click(target);
          fireEvent.click(target);
        });
        await tick(0);
        expect(stubs.revokeCalls()).toEqual([[section.rowId, keyedAttempt]]);
        await act(async () => {
          out.resolve();
          await tick(0);
        });
      } finally {
        realClock();
      }
    });

    test("a refused revoke shows the broker's refusal under its row, and goes once the row leaves", async () => {
      const user = userEvent.setup();
      const stubs = section.stub(async () => {
        throw new ApiError(403, { code: "NOT_APPROVER", error: refusal });
      });
      const queryClient = renderIn(section.section());
      const button = await screen.findByRole("button", revoke);
      await press(user, button);
      const line = await screen.findByRole("alert");
      expect(line).toHaveTextContent(`Couldn't revoke ${section.name} — ${refusal}`);
      expect(rowOf(line).previousElementSibling).toBe(rowOf(button));

      stubs.clearList();
      await act(() => queryClient.invalidateQueries());
      expect(await screen.findByText(section.empty)).toBeDefined();
      expect(screen.queryByRole("alert")).toBeNull();
    });

    test("a revoke refreshes the list, and the focus moves to the next row's Revoke", async () => {
      const user = userEvent.setup();
      const stubs = section.stub(async (id) => stubs.dropRow(id));
      renderIn(section.section());
      const button = await screen.findByRole("button", revoke);
      await press(user, button);
      await waitFor(() => expect(button).not.toBeInTheDocument());
      await waitFor(() => expect(screen.getByRole("button", other)).toHaveFocus());
      expect(stubs.revokeCalls()).toEqual([[section.rowId, keyedAttempt]]);
    });

    test("a revoke the reader stopped says it may have been made", async () => {
      jest.useFakeTimers();
      const user = userOnFakeClock();
      section.stub(async () => {
        throw new NetworkError("/api/v1/revoke", new TypeError("Failed to fetch"));
      });
      try {
        const queryClient = renderIn(section.section());
        await press(user, await screen.findByRole("button", revoke));
        await stopTheLateWrite(queryClient);
        expect(
          screen.getByText(
            stoppedWriteNote(`the revoke of ${section.name}`, "made", {
              anew: "Pressing Revoke again sends a new revoke.",
            })
          )
        ).toBeDefined();
      } finally {
        realClock();
      }
    });

    test("a list that fails to load says so, with a Retry that loads it", async () => {
      const user = userEvent.setup();
      const stubs = section.stub(async () => undefined);
      stubs.failList();
      renderIn(section.section());
      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(`Could not load ${section.noun}.`);
      stubs.clearList();
      await user.click(within(alert).getByRole("button", { name: "Retry" }));
      expect(await screen.findByText(section.empty)).toBeDefined();
    });
  });
}
