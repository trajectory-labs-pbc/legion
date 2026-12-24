import { describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";

import { issueStatuses } from "@/data/issues/fields";
import { mount } from "../../../tests/mount";
import { StatusGlyph } from "./status-glyph";

describe("the status glyph", () => {
  test("SP1 each status has its own name and its own shape", () => {
    mount(
      <>
        {issueStatuses.map((status) => (
          <StatusGlyph key={status} status={status} />
        ))}
      </>
    );
    const glyphs = screen.getAllByRole("img");
    expect(glyphs.map((glyph) => glyph.getAttribute("aria-label"))).toEqual([
      "Status: Triage",
      "Status: Icebox",
      "Status: Backlog",
      "Status: Todo",
      "Status: In progress",
      "Status: Testing",
      "Status: Needs review",
      "Status: Retro",
      "Status: Done",
    ]);
    const shapes = glyphs.map(
      (glyph) =>
        `${glyph.getAttribute("data-kind")}:${glyph.querySelector("path")?.getAttribute("d")}`
    );
    expect(new Set(shapes).size).toBe(issueStatuses.length);
  });

  test("a status this app does not know is named as the server wrote it", () => {
    mount(<StatusGlyph status="parked" />);
    expect(screen.getByRole("img", { name: "Status: parked" })).toBeDefined();
  });
});
