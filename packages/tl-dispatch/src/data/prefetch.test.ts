import { describe, expect, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { http } from "msw";

import { projectsQuery } from "@/upstream/queries";
import { issueRow } from "../../tests/issues";
import { json } from "../../tests/network";
import { answerRequests } from "../../tests/upstream";
import { reader } from "../../tests/writes";
import { openIssuesKey, pinnedIssuesQuery } from "./issues/reads";
import type { OpenIssues } from "./issues/store";
import { issuesPrefetches, prefetchOf } from "./prefetch";
import { sessionKey } from "./session";

describe("prefetchOf", () => {
  test("starts the read under upstream's key", async () => {
    answerRequests(http.get("/api/v1/projects", () => json([{ key: "AB", name: "Alpha" }])));
    const client = new QueryClient();
    await prefetchOf(projectsQuery()).start(client);
    expect(client.getQueryData(projectsQuery().queryKey)?.map((project) => project.key)).toEqual([
      "AB",
    ]);
  });
});

describe("the Issues page's prefetches", () => {
  test("read the store, the reader, the pins and the projects under the page's own keys", async () => {
    answerRequests(
      http.get("/api/v1/projects", () => json([{ key: "CORE", name: "Core" }])),
      http.get("/auth/whoami", () => json(reader)),
      http.get("/api/v1/issues", ({ request }) =>
        new URL(request.url).searchParams.get("pinned") === "true"
          ? json([issueRow({ key: "CORE-2" })])
          : json([issueRow({ key: "CORE-1" }), issueRow({ key: "CORE-2" })])
      )
    );
    const client = new QueryClient();
    await Promise.all(issuesPrefetches().map((prefetch) => prefetch.start(client)));
    const store = client.getQueryData<OpenIssues>(openIssuesKey);
    expect([...(store?.byKey.keys() ?? [])]).toEqual(["CORE-1", "CORE-2"]);
    expect(client.getQueryData(sessionKey)).toMatchObject({ login: reader.login });
    expect(client.getQueryData(pinnedIssuesQuery().queryKey)).toHaveLength(1);
    expect(client.getQueryData(projectsQuery().queryKey)).toHaveLength(1);
  });
});
