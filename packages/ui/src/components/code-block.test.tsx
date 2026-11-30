import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";

import { CodeBlock, CodeBlockBar, CodeBlockContent } from "#registry/legion/ui/code-block";

describe("CodeBlock", () => {
  it("draws its text as code, kept as written unless it wraps", () => {
    render(
      <>
        <CodeBlock size="sm">
          <CodeBlockContent>{"a  b\nc"}</CodeBlockContent>
        </CodeBlock>
        <CodeBlock>
          <CodeBlockContent wrap>long</CodeBlockContent>
        </CodeBlock>
      </>
    );
    const kept = document.querySelector('[data-size="sm"] code');
    expect(kept?.textContent).toBe("a  b\nc");
    expect(kept?.parentElement?.className).toContain("whitespace-pre");
    expect(kept?.parentElement?.className).not.toContain("whitespace-pre-wrap");
    expect(screen.getByText("long").parentElement?.className).toContain("whitespace-pre-wrap");
  });

  it("holds a bar as its first row, the language at its start and the actions at its end, with a line under it", () => {
    render(
      <CodeBlock>
        <CodeBlockBar language="ts">
          <button type="button">Copy</button>
        </CodeBlockBar>
        <CodeBlockContent>{"let a = 1;"}</CodeBlockContent>
      </CodeBlock>
    );
    const block = document.querySelector('[data-slot="code-block"]');
    const bar = document.querySelector('[data-slot="code-block-bar"]');
    expect(block?.className.split(" ")).toContain("relative");
    const classes = bar?.className.split(" ") ?? [];
    expect(classes).toEqual(
      expect.arrayContaining(["flex", "justify-between", "border-b", "border-border"])
    );
    expect(classes).not.toContain("absolute");
    expect(bar?.firstElementChild?.getAttribute("data-slot")).toBe("code-block-language");
    expect(bar?.firstElementChild?.textContent).toBe("ts");
    const actions = screen.getByRole("button", { name: "Copy" }).parentElement;
    expect(actions?.parentElement === bar && actions === bar?.lastElementChild).toBe(true);
    expect(actions?.className.split(" ")).toContain("ms-auto");
  });

  it("names no language when it has none", () => {
    render(<CodeBlockBar />);
    expect(document.querySelector('[data-slot="code-block-language"]')).toBeNull();
  });
});
