import { describe, expect, it, mock } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";

import { FailureNotice } from "#registry/legion/blocks/failure-notice";

describe("FailureNotice", () => {
  it("announces the note, with no Retry when no retry can succeed", () => {
    render(<FailureNotice note="Could not save: the name is taken." />);
    expect(screen.getByRole("alert").textContent).toBe("Could not save: the name is taken.");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("offers Retry, which runs the press again", () => {
    const retry = mock(() => undefined);
    render(<FailureNotice note="Could not save." retry={retry} />);
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("shows the Retry busy while the retry runs", () => {
    render(<FailureNotice note="Could not save." retry={() => undefined} retrying />);
    expect(screen.getByRole("button", { name: "Retry" }).hasAttribute("data-loading")).toBe(true);
  });
});
