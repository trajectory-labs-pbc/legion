import { describe, expect, it, mock } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";

import { Field, FieldRow } from "#registry/legion/blocks/field-row";

describe("FieldRow", () => {
  it("is a form that submits when it has onSubmit", () => {
    const submit = mock((event: { preventDefault: () => void }) => event.preventDefault());
    render(
      <FieldRow onSubmit={submit}>
        <Field htmlFor="name" label="Name">
          <input id="name" />
        </Field>
        <button type="submit">Add</button>
      </FieldRow>
    );
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it("is a group inside the caller's form without onSubmit", () => {
    const { container } = render(
      <FieldRow>
        <Field htmlFor="name" label="Name">
          <input id="name" />
        </Field>
      </FieldRow>
    );
    expect(container.querySelector("form")).toBeNull();
    expect(container.querySelector("[data-slot=field-row]")?.className).toContain("items-end");
  });
});

describe("Field", () => {
  it("names its control by its label", () => {
    render(
      <Field htmlFor="repository" label="Source repository">
        <input id="repository" />
      </Field>
    );
    expect(screen.getByLabelText("Source repository").id).toBe("repository");
  });

  it("shares the free width only when it grows", () => {
    const { container, rerender } = render(
      <Field htmlFor="a" label="A">
        <input id="a" />
      </Field>
    );
    const field = () => container.querySelector("[data-slot=field]")?.className ?? "";
    expect(field()).not.toContain("flex-1");
    rerender(
      <Field grow htmlFor="a" label="A">
        <input id="a" />
      </Field>
    );
    expect(field()).toContain("flex-1");
    expect(field()).toContain("min-w-40");
  });
});
