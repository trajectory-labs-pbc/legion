import { afterEach, expect, spyOn, test } from "bun:test";
import { waitFor } from "@testing-library/react";
import { act } from "react";
import { inbox } from "@/features/inbox/route";
import { answerReads, holdReads, readRefused } from "../../tests/network";
import { start } from "./start";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0).reverse()) cleanup();
});

async function startApp(): Promise<HTMLElement> {
  const root = document.createElement("div");
  document.body.append(root);
  cleanups.push(() => root.remove());
  let app: { stop(): void } | undefined;
  await act(async () => {
    app = start(root);
  });
  cleanups.push(() => act(() => app?.stop()));
  return root;
}

test("draws the app in its root, on its loading screen until the sign-in check answers", async () => {
  holdReads("/auth/whoami");
  const root = await startApp();
  expect(root.querySelector('[aria-busy="true"]')).not.toBeNull();
});

test("SHL-1 the app's client never asks a refused read again by itself", async () => {
  const { asked } = answerReads(["/auth/whoami"], () => readRefused(403));
  const root = await startApp();
  await waitFor(() =>
    expect(root.querySelector('[role="alert"]')?.textContent).toBe("Could not reach Dispatch.")
  );
  expect(asked).toHaveLength(1);
});

test("SHL-62 the Inbox's code starts to load while the sign-in check is out", async () => {
  const at = `${window.location.pathname}${window.location.search}`;
  window.history.replaceState(null, "", "/");
  cleanups.push(() => window.history.replaceState(null, "", at));
  const preload = spyOn(inbox.routes.home, "preload").mockImplementation(() => {});
  cleanups.push(() => preload.mockRestore());
  holdReads("/auth/whoami");
  await startApp();
  expect(preload).toHaveBeenCalledTimes(1);
});
