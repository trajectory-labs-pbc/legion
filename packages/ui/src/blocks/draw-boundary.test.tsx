import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { render, screen } from "@testing-library/react";

import { DrawBoundary } from "#registry/legion/blocks/draw-boundary";

function Item({ text }: { text: string }) {
  if (text === "bad") throw new Error("cannot draw");
  return <p>{text}</p>;
}

function List({ items }: { items: readonly string[] }) {
  return (
    <div>
      {items.map((text, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the test's items keep their places
        <DrawBoundary fallback={<p>Not drawn</p>} key={index} resetKey={text}>
          <Item text={text} />
        </DrawBoundary>
      ))}
    </div>
  );
}

describe("DrawBoundary", () => {
  let quiet: ReturnType<typeof spyOn>;
  beforeEach(() => {
    quiet = spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => quiet.mockRestore());

  it("puts the fallback in the place of the one item that cannot be drawn", () => {
    render(<List items={["first", "bad", "last"]} />);
    expect(screen.getByText("first")).toBeDefined();
    expect(screen.getByText("Not drawn")).toBeDefined();
    expect(screen.getByText("last")).toBeDefined();
  });

  it("tries the item again when its data changes", () => {
    const { rerender } = render(<List items={["bad"]} />);
    expect(screen.getByText("Not drawn")).toBeDefined();
    rerender(<List items={["bad"]} />);
    expect(screen.getByText("Not drawn")).toBeDefined();
    rerender(<List items={["fixed"]} />);
    expect(screen.getByText("fixed")).toBeDefined();
    expect(screen.queryByText("Not drawn")).toBeNull();
  });
});
