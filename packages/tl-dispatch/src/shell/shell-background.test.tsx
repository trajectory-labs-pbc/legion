import { afterEach, describe, expect, spyOn, test } from "bun:test";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useAddress } from "@/navigation/hooks";
import { asksWaitingCountQuery } from "@/upstream/queries";
import * as shellSeam from "@/upstream/shell";
import { useAgentRows } from "@/upstream/shell";

import { renderApp } from "../../tests/app";
import { answerShellReads, holdReads, holdShellReads, json, waitFor } from "../../tests/network";
import { settle, sleep } from "../../tests/react";
import { withServiceWorker } from "../../tests/service-worker";
import { closeRefPreview, referenceTriggerProps } from "../../tests/upstream";
import { signedInClient } from "../../tests/writes";
import { ShellBackground } from "./shell-background";

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  // The card's state outlives the tree, so it closes first.
  settle(closeRefPreview);
  for (const view of mounted.splice(0)) view.unmount();
});

/** Draws `children` as a page above the shell's background parts. */
function mount(children: ReactNode, path?: string, client = signedInClient()) {
  const view = renderApp(
    <>
      {children}
      <ShellBackground closeInboxDrawer={() => {}} inboxDrawerOpen={false} login="reader" />
    </>,
    { client, path }
  );
  mounted.push(view);
  return view;
}

describe("ShellBackground", () => {
  test("SHL-9 a part that lists every agent has the registry read", async () => {
    const { asked } = answerShellReads((url) =>
      url.endsWith("/api/v1/agents") ? json([]) : undefined
    );
    function RegistryReader() {
      useAgentRows();
      return null;
    }
    mount(<RegistryReader />);
    await waitFor(() => asked.some((url) => url.endsWith("/api/v1/agents")));
    expect(asked.filter((url) => url.endsWith("/api/v1/agents"))).toHaveLength(1);
  });

  test("SHL-10 a reference on the page opens its preview card", () => {
    holdShellReads();
    holdReads("/api/v1/issues/AB-1");
    const view = mount(
      <Link to="/issues/AB-1" {...referenceTriggerProps({ key: "AB-1", kind: "issue" })}>
        AB-1
      </Link>
    );
    // A focused reference opens the card at once, with no hover delay.
    settle(() => view.container.querySelector("a")?.focus());
    expect(document.body.querySelector('[role="tooltip"]')?.textContent).toContain("AB-1");
  });

  test("SHL-53 the installed app's badge follows the asks that wait on the person", async () => {
    holdShellReads();
    const badges: number[] = [];
    mounted.push({ unmount: withServiceWorker({}) });
    Object.defineProperty(navigator, "setAppBadge", {
      configurable: true,
      value: async (count: number) => void badges.push(count),
    });
    mounted.push({ unmount: () => void Reflect.deleteProperty(navigator, "setAppBadge") });
    const client = signedInClient();
    client.setQueryData(asksWaitingCountQuery().queryKey, 3);
    mount(null, undefined, client);
    await waitFor(() => badges.length > 0);
    settle(() => client.setQueryData(asksWaitingCountQuery().queryKey, 1));
    await waitFor(() => badges.length > 1);
    expect(badges).toEqual([3, 1]);
  });

  test("SHL-56 a link in a Markdown body to a page of Dispatch opens it in place", () => {
    holdShellReads();
    holdReads("/api/v1/issues/AB-2");
    const seen: { pathname?: string } = {};
    function Body() {
      seen.pathname = useAddress().pathname;
      return (
        <div data-markdown-body="">
          <a href={`${window.location.origin}/issues/AB-2`}>AB-2</a>
        </div>
      );
    }
    const view = mount(<Body />);
    settle(() => view.container.querySelector<HTMLElement>("[data-markdown-body] a")?.click());
    expect(seen.pathname).toBe("/issues/AB-2");
  });

  test.each([
    ["/issues/AB-1", 1],
    ["/settings", 0],
  ])(
    "SHL-57 after the paint %s loads the panels' code, and the Markdown engine %i times",
    async (path, warmed) => {
      holdShellReads();
      holdReads("/api/v1/issues/AB-1");
      const markdown = spyOn(shellSeam, "warmMarkdownRenderer").mockResolvedValue(undefined);
      const panels = spyOn(shellSeam, "loadPanelParts").mockResolvedValue(undefined);
      try {
        mount(null, path);
        await sleep(5);
        expect(markdown).toHaveBeenCalledTimes(warmed);
        expect(panels).toHaveBeenCalledTimes(1);
      } finally {
        markdown.mockRestore();
        panels.mockRestore();
      }
    }
  );
});
