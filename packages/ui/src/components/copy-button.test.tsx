import { afterEach, describe, expect, it } from "bun:test";
import { act, render, screen } from "@testing-library/react";

import { CopyButton } from "#registry/legion/ui/copy-button";

const clipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");

/** A clipboard that keeps what it is given, or refuses it. */
function stubClipboard(refuse = false): string[] {
  const copied: string[] = [];
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: (text: string) => {
        if (refuse) return Promise.reject(new Error("denied"));
        copied.push(text);
        return Promise.resolve();
      },
    },
  });
  return copied;
}

afterEach(() => {
  if (clipboard === undefined) Reflect.deleteProperty(navigator, "clipboard");
  else Object.defineProperty(navigator, "clipboard", clipboard);
});

describe("CopyButton", () => {
  it("puts its text on the clipboard, and says the copy took", async () => {
    const copied = stubClipboard();
    const heard: boolean[] = [];
    render(<CopyButton label="Copy code" onCopied={(took) => heard.push(took)} text="make" />);
    const button = screen.getByRole("button", { name: "Copy code" });
    expect(button.dataset.slot).toBe("copy-button");
    await act(async () => button.click());
    expect(copied).toEqual(["make"]);
    expect(heard).toEqual([true]);
  });

  it("runs the onClick a wrapper gives it, and still copies", async () => {
    const copied = stubClipboard();
    let clicks = 0;
    render(
      <CopyButton
        onClick={() => {
          clicks += 1;
        }}
        text="make"
      />
    );
    await act(async () => screen.getByRole("button", { name: "Copy" }).click());
    expect(clicks).toBe(1);
    expect(copied).toEqual(["make"]);
  });

  it("says the copy did not take when the clipboard refuses it", async () => {
    stubClipboard(true);
    const heard: boolean[] = [];
    render(<CopyButton onCopied={(took) => heard.push(took)} text="make" />);
    await act(async () => screen.getByRole("button", { name: "Copy" }).click());
    expect(heard).toEqual([false]);
  });
});
