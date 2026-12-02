import { afterEach, expect, test } from "bun:test";
import { act } from "react";

import { readRetry } from "@/data/read";
import { APP_QUERY_DEFAULTS } from "@/upstream/api";

import { holdReads } from "../../tests/network";
import { APP_QUERIES, start } from "./start";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0).reverse()) cleanup();
});

test("draws the app in its root, on its loading screen until the sign-in check answers", async () => {
  holdReads("/auth/whoami");
  const root = document.createElement("div");
  document.body.append(root);
  cleanups.push(() => root.remove());
  let app: { stop(): void } | undefined;
  await act(async () => {
    app = start(root);
  });
  cleanups.push(() => act(() => app?.stop()));
  expect(root.querySelector('[aria-busy="true"]')).not.toBeNull();
});

test("every query takes upstream's defaults, with readRetry as its retry policy", () => {
  expect(APP_QUERIES).toEqual({ ...APP_QUERY_DEFAULTS, retry: readRetry });
});
