import { afterEach, describe, expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { waitFor } from "@testing-library/react";
import { http } from "msw";
import { act } from "react";
import { userPreferenceStorageKey } from "@/upstream/data-hooks";
import { MemoryNavigationProvider } from "../../tests/navigation";
import { holdShellReads, json } from "../../tests/network";
import { render } from "../../tests/react";
import { answerRequests } from "../../tests/upstream";
import { reader, signedInClient } from "../../tests/writes";
import { ShellDialogs } from "./shell-dialogs";

const noop = () => {};

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  window.localStorage.clear();
});

function dialogs(createOpen: boolean) {
  return (
    <ShellDialogs
      closeCreate={noop}
      closeSearch={noop}
      createOpen={createOpen}
      flagsOpen={false}
      setFlagsOpen={noop}
      searchOpen={false}
      shortcuts={{ open: false, sections: [], setOpen: noop, toggle: noop }}
    />
  );
}

const form = () => document.body.querySelector('form[aria-label="Create issue"]');

describe("ShellDialogs", () => {
  test("draws the new-issue dialog, whose code is its own chunk, only while it is open", async () => {
    holdShellReads();
    const client = new QueryClient();
    const wrapped = (createOpen: boolean) => (
      <QueryClientProvider client={client}>
        <MemoryNavigationProvider path="/">{dialogs(createOpen)}</MemoryNavigationProvider>
      </QueryClientProvider>
    );
    const view = render(wrapped(false));
    mounted.push(view);
    // The shell loads the dialog's code when it mounts.
    await act(async () => {
      await import("@/upstream/widgets/create-issue");
    });
    expect(form()).toBeNull();
    view.rerender(wrapped(true));
    await waitFor(() => expect(form()).not.toBeNull());
    // Closed, it is gone, so the next open starts a fresh draft.
    view.rerender(wrapped(false));
    expect(form()).toBeNull();
  });

  test.each([
    ["tabs", "ZZ"],
    ["outline", "AB"],
  ] as const)(
    "SHL-46 at an address only the new issue page knows, a reader who draws the %s page has a new issue's project preselected as %s",
    async (choice, preselected) => {
      holdShellReads();
      answerRequests(
        http.get("/api/v1/projects", () =>
          json([
            { key: "ZZ", name: "Zed" },
            { key: "AB", name: "Alpha" },
          ])
        )
      );
      if (choice === "outline") {
        window.localStorage.setItem(userPreferenceStorageKey(reader.login, "issue.page"), choice);
      }
      const view = render(
        <QueryClientProvider client={signedInClient()}>
          <MemoryNavigationProvider path="/issues/AB-1/threads">
            {dialogs(true)}
          </MemoryNavigationProvider>
        </QueryClientProvider>
      );
      mounted.push(view);
      await waitFor(() => expect(form()?.querySelector("select")?.value).toBe(preselected));
    }
  );
});
