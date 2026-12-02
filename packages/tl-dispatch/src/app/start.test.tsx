import { afterEach, expect, test } from "bun:test";
import { waitFor } from "@testing-library/react";
import { act } from "react";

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
