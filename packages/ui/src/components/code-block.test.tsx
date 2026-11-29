import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";

import { CodeBlock, CodeBlockContent } from "#registry/legion/ui/code-block";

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
});
