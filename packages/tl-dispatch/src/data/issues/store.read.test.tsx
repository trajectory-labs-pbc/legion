import { describe, expect, test } from "bun:test";
import { QueryClientProvider } from "@tanstack/react-query";
import { http } from "msw";

import { APP_QUERY_DEFAULTS, DispatchQueryClient } from "@/upstream/api";
import { mount } from "../../../tests/mount";
import { json } from "../../../tests/network";
import { settle, sleep } from "../../../tests/react";
import { answerRequests } from "../../../tests/upstream";
import { until } from "../../../tests/wait";
import type { Read } from "../read";
import { type OpenIssues, openIssuesKey, useOpenIssues } from "./store";

const issue = (key: string) => ({
  key,
  title: `Title of ${key}`,
  status: "todo",
  updated_at: "2026-12-02T11:00:00Z",
});

/** Answers the issue list with each of `answers` in turn, the last one from then on; `asked`
 *  holds each request's query. */
function answerIssues(...answers: (() => Response)[]) {
  const asked: URLSearchParams[] = [];
  answerRequests(
    http.get("/api/v1/issues", ({ request }) => {
      asked.push(new URL(request.url).searchParams);
      const answer = answers[Math.min(asked.length - 1, answers.length - 1)];
      if (answer === undefined) throw new Error("no answer for the issue list");
      return answer();
    })
  );
  return asked;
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

describe("useOpenIssues", () => {
  test("reads nothing while it is not enabled", async () => {
    const asked = answerIssues(() => json([issue("A-1")]));
    const { read } = mountStore(false);
    await settle(() => sleep(50));
    expect(asked).toHaveLength(0);
    expect(read().state).toBe("loading");
  });

  test("reads every open issue, and keeps them through a failed changed read", async () => {
    const asked = answerIssues(
      () => json([issue("A-1"), issue("A-2")]),
      () => json({ code: "INTERNAL", error: "internal server error" }, 500)
    );
    const { client, read } = mountStore(true);
    await until(() => read().state === "ready");
    expect(asked[0]?.get("open")).toBe("true");
    await settle(() => client.refetchQueries({ queryKey: openIssuesKey }));
    expect(asked[1]?.has("updated_since")).toBe(true);
    expect(asked[1]?.has("open")).toBe(false);
    const state = read();
    expect(state.state).toBe("ready");
    if (state.state !== "ready") return;
    expect([...state.data.byKey.keys()]).toEqual(["A-1", "A-2"]);
    expect(state.refreshError).toBeInstanceOf(Error);
  });

  test("reads the changed issues when the app's own write refreshes the issue lists", async () => {
    const asked = answerIssues(() => json([issue("A-1")]));
    const { client, read } = mountStore(true);
    await until(() => read().state === "ready");
    await settle(() => client.invalidateQueries({ queryKey: ["issues"] }));
    await until(() => asked.length === 2);
    expect(asked[1]?.has("updated_since")).toBe(true);
  });
});
