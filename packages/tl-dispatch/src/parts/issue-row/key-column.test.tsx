import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { mount } from "../../../tests/mount";
import { KEY_SLOT, useKeyColumn } from "./key-column";

// The test DOM lays nothing out: a key box is 8 px for each character of its key until the list
// gives it a width.
const measure = HTMLElement.prototype.getBoundingClientRect;
beforeEach(() => {
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    const width =
      this.style.width === ""
        ? (this.textContent?.length ?? 0) * 8
        : Number.parseFloat(this.style.width);
    return new DOMRect(0, 0, width, 20);
  };
});
afterEach(() => {
  HTMLElement.prototype.getBoundingClientRect = measure;
});

function Keys({ keys }: { keys: readonly string[] }) {
  const { listRef, keyWidth } = useKeyColumn(keys);
  return (
    <div ref={listRef}>
      {keys.map((key) => (
        <span data-slot={KEY_SLOT} key={key} style={{ width: keyWidth }}>
          {key}
        </span>
      ))}
    </div>
  );
}

const widths = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>(`[data-slot=${KEY_SLOT}]`)].map(
    (key) => key.style.width
  );

describe("useKeyColumn", () => {
  test("sets every key box to the longest key's width, and measures again when the keys change", () => {
    const view = mount(<Keys keys={["AB-1", "AB-12", "ABCDEF-3712"]} />);
    expect(widths(view.container)).toEqual(["88px", "88px", "88px"]);
    view.rerender(<Keys keys={["AB-1", "AB-12"]} />);
    expect(widths(view.container)).toEqual(["40px", "40px"]);
  });
});
