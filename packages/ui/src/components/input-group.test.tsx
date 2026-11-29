import { describe, expect, it, vi } from "bun:test";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
} from "#registry/legion/ui/input-group";

describe("InputGroup", () => {
  it("types into its field and tabs on to its button", async () => {
    const onClick = vi.fn();
    render(
      <InputGroup>
        <InputGroupAddon>
          <InputGroupText>https://</InputGroupText>
        </InputGroupAddon>
        <InputGroupInput aria-label="Address" />
        <InputGroupAddon align="inline-end">
          <InputGroupButton aria-label="Go" onClick={onClick} />
        </InputGroupAddon>
      </InputGroup>
    );
    const input = screen.getByRole("textbox", { name: "Address" });
    await userEvent.tab();
    expect(document.activeElement).toBe(input);
    await userEvent.keyboard("example.com");
    expect((input as HTMLInputElement).value).toBe("example.com");
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Go" }));
    await userEvent.keyboard("{Enter}");
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("draws its field's focus on its own 1 px edge with edgeFocus, not as the offset outline", () => {
    render(
      <>
        <InputGroup aria-label="Edge" edgeFocus>
          <InputGroupTextarea aria-label="Message" />
        </InputGroup>
        <InputGroup aria-label="Outline">
          <InputGroupTextarea aria-label="Note" />
        </InputGroup>
      </>
    );
    const focusTokens = (name: string) =>
      screen
        .getByRole("group", { name })
        .className.split(" ")
        .filter((token) => token.includes(":focus-visible]:"))
        .map((token) => token.slice(token.lastIndexOf("]:") + 2));
    expect(focusTokens("Edge")).toEqual(["outline-1", "-outline-offset-1", "outline-focus"]);
    expect(focusTokens("Outline")).toEqual(["outline-2", "outline-offset-2", "outline-focus"]);
  });

  it("focuses its field when its addon text is pressed", async () => {
    render(
      <InputGroup>
        <InputGroupTextarea aria-label="Note" />
        <InputGroupAddon align="block-end">
          <InputGroupText>Markdown</InputGroupText>
        </InputGroupAddon>
      </InputGroup>
    );
    await userEvent.click(screen.getByText("Markdown"));
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Note" }));
  });

  it("is a header control's 28 px with size sm, and a form field's 32 px by default", () => {
    render(
      <>
        <InputGroup aria-label="Form">
          <InputGroupInput aria-label="Name" />
        </InputGroup>
        <InputGroup aria-label="Header" size="sm">
          <InputGroupInput aria-label="Search" />
        </InputGroup>
      </>
    );
    const heights = (name: string) =>
      screen
        .getByRole("group", { name })
        .className.split(" ")
        .filter((token) => /^h-/.test(token));
    expect(heights("Form")).toEqual(["h-8"]);
    expect(heights("Header")).toEqual(["h-control-sm"]);
  });
});
