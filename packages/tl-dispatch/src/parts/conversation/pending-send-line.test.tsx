import { describe, expect, mock, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { mount } from "../../../tests/mount";
import { PendingSendLine } from "./pending-send-line";

describe("PendingSendLine", () => {
  test("LV-39 a refused send's Retry and Discard act on it, and its reason is no status", async () => {
    const onRetry = mock(() => undefined);
    const onDiscard = mock(() => undefined);
    mount(
      <PendingSendLine
        failed
        onDiscard={onDiscard}
        onRetry={onRetry}
        text="Could not send: the body is empty"
      />
    );
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByText("Could not send: the body is empty").className).toContain(
      "text-danger"
    );
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    await userEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onDiscard).toHaveBeenCalledTimes(1);
  });

  test("LV-40 Stop trying stops a late send; once pressed it reads Stopping… and takes no press", async () => {
    const onStop = mock(() => undefined);
    const view = mount(
      <PendingSendLine failed={false} stop={{ onStop, stopping: false }} text="Still sending" />
    );
    expect(screen.getByRole("status").textContent).toBe("Still sending");
    await userEvent.click(screen.getByRole("button", { name: "Stop trying" }));
    expect(onStop).toHaveBeenCalledTimes(1);
    view.rerender(
      <PendingSendLine failed={false} stop={{ onStop, stopping: true }} text="Still sending" />
    );
    const stopping = screen.getByRole("button", { name: "Stopping…" });
    expect(stopping.getAttribute("aria-disabled")).toBe("true");
    await userEvent.click(stopping);
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  test("LV-41 a waiting send's Discard drops it", async () => {
    const onDiscard = mock(() => undefined);
    mount(<PendingSendLine failed={false} onDiscard={onDiscard} text="Waiting to send" />);
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(onDiscard).toHaveBeenCalledTimes(1);
  });
});
