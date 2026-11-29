import { describe, expect, test } from "bun:test";

import type { CredentialPendingRow } from "@/upstream/contract";
import { PENDING_CREDENTIAL_REQUEST } from "../../../tests/inbox";
import { credentialsHoldEmptyList, searchWordsOf } from "./empty-list";

const listed = (requests: CredentialPendingRow[]) => ({ requests, status: "listed" as const });
const expired: CredentialPendingRow = { ...PENDING_CREDENTIAL_REQUEST, state: "expired" };

describe("the search words", () => {
  test("INB-12 are the lowercased words of the address, and spaces or text past the cap are none", () => {
    expect(searchWordsOf(" Deploy  web ")).toEqual(["deploy", "web"]);
    expect(searchWordsOf("deploy web\tdocs")).toEqual(["deploy", "web", "docs"]);
    expect(searchWordsOf(undefined)).toEqual([]);
    expect(searchWordsOf("   ")).toEqual([]);
    expect(searchWordsOf(`${" ".repeat(1000)}deploy`)).toEqual([]);
  });
});

describe("the credential requests and the empty list", () => {
  test("INB-34 a list that loads, failed or waits on a decision holds the empty list", () => {
    expect(credentialsHoldEmptyList({ requests: [], status: "loading" })).toBe(true);
    expect(credentialsHoldEmptyList({ requests: [], status: "failed" })).toBe(true);
    expect(credentialsHoldEmptyList(listed([expired, PENDING_CREDENTIAL_REQUEST]))).toBe(true);
  });

  test("INB-34 no broker, no request or only expired ones let the list say it is empty", () => {
    expect(credentialsHoldEmptyList(listed([]))).toBe(false);
    expect(credentialsHoldEmptyList(listed([expired]))).toBe(false);
  });
});
