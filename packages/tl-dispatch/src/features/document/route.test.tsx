import { describe, expect, test } from "bun:test";

import { projectDocument } from "./route";

const layoutAt = (search: string) => {
  const { layout } = projectDocument.routes.document;
  if (typeof layout !== "function") throw new Error("the document's layout reads no address");
  return layout({ pathname: "/projects/CORE/documents/plan", search });
};

describe("a project document's frame", () => {
  test("the read view meets the panel's edges and fills the viewport (FR4)", () => {
    expect(layoutAt("")).toMatchObject({ flush: true, fillsViewport: true });
  });

  test("an address that opens upstream's editor keeps upstream's frame", () => {
    for (const search of ["?mode=edit", "?comment=c1", "?version=3"]) {
      expect(layoutAt(search)).not.toHaveProperty("flush");
    }
  });
});
