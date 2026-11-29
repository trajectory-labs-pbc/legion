import { describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";

import { mount } from "../../../tests/mount";
import { ComposerLines } from "./composer-tools";

describe("ComposerLines", () => {
  test("LV-55 the line on the latest switch quotes the session's answer, as a status", () => {
    mount(
      <ComposerLines
        notice={undefined}
        status={{
          words: "The session answered: ",
          reply: { body: "Model set to anthropic/opus.", id: "m2", tree: undefined },
        }}
      />
    );
    expect(screen.getByRole("status").textContent).toBe(
      "The session answered: Model set to anthropic/opus."
    );
  });

  test("LV-56 the notice says why a session offers no picker", () => {
    mount(
      <ComposerLines
        notice="This session switches its model and thinking level only at its own terminal."
        status={undefined}
      />
    );
    expect(
      screen.getByText(
        "This session switches its model and thinking level only at its own terminal."
      )
    ).toBeDefined();
    expect(screen.queryByRole("status")).toBeNull();
  });
});
