import { describe, expect, test } from "bun:test";
import { QueryClientProvider } from "@tanstack/react-query";

import { APP_QUERY_DEFAULTS, DispatchQueryClient } from "@/upstream/api";
import { issueRow } from "../../../tests/issues";
import { mount } from "../../../tests/mount";
import { answerReads, json, readFailed, readRefused } from "../../../tests/network";
import { settle, sleep } from "../../../tests/react";
import { until } from "../../../tests/wait";
import type { Read } from "../read";
import type { ShownFault } from "../read-failure";
import {
  openIssuesKey,
  useOpenIssues,
  useOpenIssuesRefreshFault,
  usePinnedIssueKeys,
} from "./reads";
import type { OpenIssues } from "./store";

/** Answers the issue list with each of `answers` in turn, the last one from then on; returns
 *  each read's address. */
function answerIssues(...answers: (() => Response)[]) {
  let reads = 0;
  return answerReads(["/api/v1/issues"], () => answers[Math.min(reads++, answers.length - 1)]?.())
    .asked;
}

function mountStore(enabled: boolean) {
  const client = new DispatchQueryClient({
    defaultOptions: { queries: { ...APP_QUERY_DEFAULTS, retry: false } },
  });
  let read: Read<OpenIssues> = { state: "loading" };
  function Probe() {
    read = useOpenIssues({ enabled });
    return null;
  }
  mount(
    <QueryClientProvider client={client}>
      <Probe />
    </QueryClientProvider>
  );
  return { client, read: () => read };
}

const query = (url: string | undefined) => new URL(url ?? "", "http://localhost").searchParams;

describe("useOpenIssues", () => {
  test("reads nothing while it is not enabled", async () => {
    const asked = answerIssues(() => json([issueRow({ key: "A-1" })]));
    const { read } = mountStore(false);
    await settle(() => sleep(50));
    expect(asked).toHaveLength(0);
    expect(read().state).toBe("loading");
  });

  test("asks for every open issue, then for the changed issues of every state", async () => {
    const asked = answerIssues(() => json([issueRow({ key: "A-1" })]));
    const { client, read } = mountStore(true);
    await until(() => read().state === "ready");
    expect(query(asked[0]).get("open")).toBe("true");
    await settle(() => client.refetchQueries({ queryKey: openIssuesKey }));
    expect(asked).toHaveLength(2);
    expect(query(asked[1]).has("updated_since")).toBe(true);
    expect(query(asked[1]).has("open")).toBe(false);
  });

  test("asks for a read every 30 seconds", async () => {
    answerIssues(() => json([]));
    const { client, read } = mountStore(true);
    await until(() => read().state === "ready");
    const cached = client.getQueryCache().find({ queryKey: openIssuesKey });
    const interval = cached?.observers[0]?.options.refetchInterval;
    // The app's query client wraps a set interval in a function of its query.
    expect(typeof interval).toBe("function");
    if (typeof interval !== "function" || cached === undefined) return;
    expect(interval(cached)).toBe(30_000);
  });

  test("keeps the last issues through a failed read", async () => {
    answerIssues(() => json([issueRow({ key: "A-1" }), issueRow({ key: "A-2" })]), readFailed);
    const { client, read } = mountStore(true);
    await until(() => read().state === "ready");
    await settle(() => client.refetchQueries({ queryKey: openIssuesKey }));
    const state = read();
    expect(state.state).toBe("ready");
    if (state.state !== "ready") return;
    expect([...state.data.byKey.keys()]).toEqual(["A-1", "A-2"]);
    expect(state.refreshError).toBeInstanceOf(Error);
  });

  test("reads the changed issues when the issue lists are refreshed", async () => {
    const asked = answerIssues(() => json([issueRow({ key: "A-1" })]));
    const { client, read } = mountStore(true);
    await until(() => read().state === "ready");
    await settle(() => client.invalidateQueries({ queryKey: ["issues"] }));
    await until(() => asked.length === 2);
    expect(query(asked[1]).has("updated_since")).toBe(true);
  });
});

function mountFault() {
  const client = new DispatchQueryClient({
    defaultOptions: { queries: { ...APP_QUERY_DEFAULTS, retry: false } },
  });
  let fault: ShownFault | undefined;
  function Probe() {
    fault = useOpenIssuesRefreshFault(useOpenIssues());
    return null;
  }
  mount(
    <QueryClientProvider client={client}>
      <Probe />
    </QueryClientProvider>
  );
  return { client, fault: () => fault };
}

describe("useOpenIssuesRefreshFault", () => {
  test("is none while the last read answered", async () => {
    answerIssues(() => json([issueRow({ key: "A-1" })]));
    const { fault } = mountFault();
    await settle(() => sleep(20));
    expect(fault()).toBeUndefined();
  });

  test("a failed refresh offers a Retry that reads again", async () => {
    const asked = answerIssues(() => json([issueRow({ key: "A-1" })]), readFailed);
    const { client, fault } = mountFault();
    await until(() => asked.length === 1);
    await settle(() => client.refetchQueries({ queryKey: openIssuesKey }));
    await until(() => fault() !== undefined);
    expect(fault()?.refresh).toBe(true);
    expect(fault()?.refusal).toBeUndefined();
    await settle(() => fault()?.retry?.());
    await until(() => asked.length === 3);
  });

  test("a refused refresh offers no Retry", async () => {
    answerIssues(
      () => json([issueRow({ key: "A-1" })]),
      () => readRefused(403)
    );
    const { client, fault } = mountFault();
    await settle(() => sleep(20));
    await settle(() => client.refetchQueries({ queryKey: openIssuesKey }));
    await until(() => fault() !== undefined);
    expect(fault()?.refusal).toBe("forbidden");
    expect(fault()?.retry).toBeUndefined();
  });
});

describe("usePinnedIssueKeys", () => {
  function mountPinned(enabled: boolean) {
    const client = new DispatchQueryClient({
      defaultOptions: { queries: { ...APP_QUERY_DEFAULTS, retry: false } },
    });
    let read: Read<ReadonlySet<string>> = { state: "loading" };
    function Probe() {
      read = usePinnedIssueKeys({ enabled });
      return null;
    }
    mount(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>
    );
    return () => read;
  }

  test("reads the reader's pinned issues, the sidebar's read, as keys", async () => {
    const asked = answerIssues(() => json([issueRow({ key: "A-1" }), issueRow({ key: "B-4" })]));
    const read = mountPinned(true);
    await until(() => read().state === "ready");
    expect(query(asked[0]).get("pinned")).toBe("true");
    const state = read();
    if (state.state !== "ready") throw new Error("not ready");
    expect([...state.data]).toEqual(["A-1", "B-4"]);
  });

  test("reads nothing while it is not enabled", async () => {
    const asked = answerIssues(() => json([]));
    mountPinned(false);
    await settle(() => sleep(50));
    expect(asked).toHaveLength(0);
  });
});
