import { describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { mount } from "../../../tests/mount";
import { ToolCallLine } from "./tool-call-line";

describe("ToolCallLine", () => {
  test("its hover fills the line in the highlight's shape, the fill pulled out so the text keeps its edge", () => {
    mount(<ToolCallLine input="{}" name="read_file" state="done" summary="src/a.ts" />);
    const line = screen.getByRole("button", { name: /read_file/ });
    const classes = line.className.split(" ");
    expect(classes).toEqual(
      expect.arrayContaining(["hover:bg-secondary", "rounded-md", "-mx-1.5", "px-1.5"])
    );
    // A colour on the line alone changes nothing a person sees: its parts set their own.
    expect(classes.filter((name) => name.startsWith("hover:text-"))).toEqual([]);
  });

  test("opens to show what went in and what came out", async () => {
    mount(
      <ToolCallLine input="{ path }" name="read_file" output="text" state="done" summary="a.ts" />
    );
    expect(screen.queryByText("Input")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /read_file/ }));
    expect(screen.getByText("Input")).toBeDefined();
    expect(screen.getByText("Output")).toBeDefined();
  });
});
