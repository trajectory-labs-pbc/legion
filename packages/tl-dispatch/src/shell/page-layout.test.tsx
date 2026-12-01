import { afterEach, describe, expect, test } from "bun:test";
import { userPreferenceStorageKey } from "@/upstream/data-hooks";

import { renderApp } from "../../tests/app";
import { holdShellReads } from "../../tests/network";
import { reader, signedInClient } from "../../tests/writes";
import { type PageLayout, useCurrentRoute } from "./page-layout";

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  window.localStorage.clear();
});

/** The issue and the project the shell reads at `path`. */
function shellReads(path: string) {
  const seen: { layout?: PageLayout } = {};
  function Probe() {
    seen.layout = useCurrentRoute()?.layout;
    return null;
  }
  holdShellReads();
  mounted.push(renderApp(<Probe />, { path, client: signedInClient() }));
  return { issue: seen.layout?.issue, project: seen.layout?.project };
}

const THREADS = "/issues/AB-1/threads";

describe("useCurrentRoute", () => {
  test("SHL-46 where the reader draws today's issue page, an address only the new page knows names no issue and no project", () => {
    expect(shellReads(THREADS)).toEqual({ issue: undefined, project: undefined });
    expect(shellReads("/issues/AB-1/plan")).toEqual({ issue: "AB-1", project: "AB" });
  });

  test("SHL-46 where the reader draws the new issue page, the same address is the issue's", () => {
    window.localStorage.setItem(userPreferenceStorageKey(reader.login, "issue.page"), "outline");
    expect(shellReads(THREADS)).toEqual({ issue: "AB-1", project: "AB" });
  });
});
