import { describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import { REFERENCE_HINT } from "@/data/reference-picker";
import { mount } from "../../../tests/mount";
import { ComposerLines } from "./composer-tools";

const HINT = { id: "hint", text: "Pick with @" };

describe("ComposerLines", () => {
  test("LV-55 the line on the latest switch quotes the session's answer, as a status", () => {
    mount(
      <ComposerLines
        hint={HINT}
        notice={undefined}
        place={undefined}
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
        hint={HINT}
        notice="This session switches its model and thinking level only at its own terminal."
        place={undefined}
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

  test("LV-42 the line under the box says how to open the pickers and who a pick tells", () => {
    mount(
      <>
        <textarea aria-describedby="hint" aria-label="Message" />
        <ComposerLines
          hint={{ id: "hint", text: REFERENCE_HINT }}
          notice={undefined}
          place={undefined}
          status={undefined}
        />
      </>
    );
    expect(screen.getByRole("textbox", { name: "Message" })).toHaveAccessibleDescription(
      "Type @ for an agent, a role or a person, # for an issue, [[ for anything else. A picked agent or role gets a link, and a picked person shows as a name without one. Nobody you pick is told. The message goes to this agent."
    );
  });

  const listed = () =>
    mount(
      <ComposerLines
        hint={HINT}
        notice={undefined}
        place={{ kind: "listed", host: "build-host", dir: "/workspaces/planner" }}
        status={undefined}
      />
    );

  test("LV-59 the row under the box names the machine the session runs on", () => {
    listed();
    expect(screen.getByTitle("The machine this session runs on").textContent).toBe("build-host");
  });

  test("LV-60 the row under the box shows the directory, whole in its title", () => {
    listed();
    expect(screen.getByTitle("/workspaces/planner").textContent).toBe("/workspaces/planner");
  });

  test("LV-61 a session the live list no longer holds may have ended", () => {
    mount(
      <ComposerLines
        hint={HINT}
        notice={undefined}
        place={{ kind: "unlisted" }}
        status={undefined}
      />
    );
    expect(screen.getByText("Not in the live session list — it may have ended.")).toBeDefined();
  });
});
