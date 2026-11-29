import { describe, expect, mock, test } from "bun:test";
import { fireEvent, screen } from "@testing-library/react";

import { mount } from "../../tests/mount";
import { listKeys } from "./list-keys";

function mountBox(taken: boolean) {
  const press = mock((_key: string) => taken);
  mount(<textarea aria-label="Message" onKeyDown={listKeys(press)} />);
  return { box: screen.getByRole("textbox", { name: "Message" }), press };
}

describe("listKeys", () => {
  test("LV-51 a key the open list takes never reaches Send", () => {
    const { box, press } = mountBox(true);
    expect(fireEvent.keyDown(box, { key: "Enter" })).toBe(false);
    expect(press).toHaveBeenCalledWith("Enter");
  });

  test("LV-51 a key the list leaves stays the box's", () => {
    const { box } = mountBox(false);
    expect(fireEvent.keyDown(box, { key: "Enter" })).toBe(true);
  });

  test("LV-51 a key of an input method's composition, or with Shift, is the box's", () => {
    const { box, press } = mountBox(true);
    expect(fireEvent.keyDown(box, { key: "Enter", isComposing: true })).toBe(true);
    expect(fireEvent.keyDown(box, { key: "Enter", shiftKey: true })).toBe(true);
    expect(fireEvent.keyDown(box, { key: "ArrowDown", keyCode: 229 })).toBe(true);
    expect(press).not.toHaveBeenCalled();
  });

  test("LV-51 Safari's Enter that confirms a composition neither picks nor sends", () => {
    const { box, press } = mountBox(true);
    expect(fireEvent.keyDown(box, { key: "Enter", keyCode: 229 })).toBe(false);
    expect(press).not.toHaveBeenCalled();
  });
});
