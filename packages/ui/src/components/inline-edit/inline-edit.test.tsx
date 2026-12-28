import { describe, expect, it, mock } from "bun:test";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";

import { InlineEdit } from "./inline-edit";

function draw() {
  const onSave = mock((_value: string) => {});
  function Title() {
    const [saved, setSaved] = useState("Old title");
    const [value, setValue] = useState(saved);
    const [editing, setEditing] = useState(false);
    return (
      <>
        <InlineEdit
          editing={editing}
          label="Title"
          maxLength={12}
          onChange={setValue}
          onDiscard={() => setValue(saved)}
          onEditingChange={setEditing}
          onSave={() => {
            setSaved(value);
            onSave(value);
          }}
          value={value}
        />
        <input aria-label="Elsewhere" />
      </>
    );
  }
  render(<Title />);
  return onSave;
}

const edit = async (keys: string) => {
  await userEvent.click(screen.getByRole("button", { name: "Old title" }));
  await userEvent.keyboard(keys);
};

describe("InlineEdit", () => {
  it("IE2 saves on Enter, once", async () => {
    const onSave = draw();
    await edit("New title{Enter}");
    expect(onSave.mock.calls).toEqual([["New title"]]);
    expect(screen.getByRole("button", { name: "New title" })).toBeDefined();
  });

  it("IE2 saves as the focus leaves it", async () => {
    const onSave = draw();
    await edit("New title");
    await userEvent.click(screen.getByLabelText("Elsewhere"));
    expect(onSave.mock.calls).toEqual([["New title"]]);
  });

  it("IE2 puts the text back on Escape and saves nothing", async () => {
    const onSave = draw();
    await edit("New title{Escape}");
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Old title" })).toBeDefined();
  });

  it("takes no more than its longest text", async () => {
    const onSave = draw();
    await edit("New title, longer{Enter}");
    expect(onSave.mock.calls).toEqual([["New title, l"]]);
  });

  it("keeps an empty text in its field, which takes the next words whole", async () => {
    const onSave = draw();
    await edit("{Backspace}{Enter}");
    expect(screen.queryByRole("button")).toBeNull();
    await userEvent.click(screen.getByRole("textbox", { name: "Title" }));
    await userEvent.keyboard("New title{Enter}");
    expect(onSave.mock.calls).toEqual([[""], ["New title"]]);
    expect(screen.getByRole("button", { name: "New title" })).toBeDefined();
  });
});
