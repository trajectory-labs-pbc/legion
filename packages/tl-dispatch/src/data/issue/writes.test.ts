import { describe, expect, test } from "bun:test";

import { ownRepoLabel } from "./writes";

const link = { url: "https://github.com/Acme/checkout/issues/9" };

describe("ownRepoLabel", () => {
  test("is the label that names the repository the issue came from", () => {
    const labels = ["api", "repo:acme/checkout", "repo:acme/other"];
    expect(ownRepoLabel({ external_links: [link], labels })).toBe("repo:acme/checkout");
  });

  test("is none where no link says the issue came from there", () => {
    const pull = { url: "https://github.com/acme/checkout/pull/9" };
    const labels = ["repo:acme/checkout"];
    expect(ownRepoLabel({ external_links: [], labels })).toBeUndefined();
    expect(ownRepoLabel({ external_links: [pull], labels })).toBeUndefined();
  });
});
