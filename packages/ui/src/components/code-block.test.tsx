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

  it("holds a bar over its top end, with the language and the actions", () => {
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
    expect(bar?.className.split(" ")).toEqual(
      expect.arrayContaining(["absolute", "end-2", "top-2"])
    );
    expect(bar?.querySelector('[data-slot="code-block-language"]')?.textContent).toBe("ts");
    expect(screen.getByRole("button", { name: "Copy" }).parentElement === bar).toBe(true);
  });

  it("names no language when it has none", () => {
    render(<CodeBlockBar />);
    expect(document.querySelector('[data-slot="code-block-language"]')).toBeNull();
  });
});
