import { describe, expect, mock, test } from "bun:test";
import { TriggerList, type TriggerNote, type TriggerRow } from "@legion/ui/components/trigger-list";
import { fireEvent, screen, within } from "@testing-library/react";
import { REFERENCE_HINT } from "@/data/reference-picker";
import { PARTS_KEY } from "@/parts/conversation";
import { mount } from "../../../tests/mount";
import { tooltipOf } from "../../../tests/react";
import { ComposerLines, ComposerStatus, MACHINE_LABEL, SettingsNotice } from "./composer-tools";

const HINT = { id: "hint", text: "Pick with @" };

describe("ComposerLines and ComposerStatus", () => {
  test("LV-55 the line on the latest switch quotes the session's answer, as a status", () => {
    mount(
      <ComposerStatus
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

  test("LV-56 the notice says in short why a session offers no picker, the whole sentence in its tooltip", async () => {
    const sentence = "This session switches its model and thinking level only at its own terminal.";
    mount(
      <SettingsNotice
        controls={{ model: undefined, thinking: { kind: "text", text: "model default" } }}
        notice={sentence}
      />
    );
    const words = screen.getByText("Set at its terminal");
    expect((await tooltipOf(words)).text).toBe(sentence);
  });

  test("LV-56 a session that reports no settings says so in short", () => {
    mount(
      <SettingsNotice
        controls={{ model: undefined, thinking: undefined }}
        notice="This session does not report its model and thinking level."
      />
    );
    expect(screen.getByText("Settings not reported")).toBeDefined();
  });

  test("LV-42 the line under the box says how to open the pickers and who a pick tells", () => {
    mount(
      <>
        <textarea aria-describedby="hint" aria-label="Message" />
        <ComposerLines hint={{ id: "hint", text: REFERENCE_HINT }} place={undefined} />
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
        place={{ kind: "listed", host: "build-host", dir: "/workspaces/planner" }}
      />
    );

  test("LV-59 the row under the box names the machine the session runs on, in its tooltip", async () => {
    listed();
    expect((await tooltipOf(screen.getByText("build-host"))).text).toBe(MACHINE_LABEL);
  });

  test("LV-60 the row under the box shows the directory in the code face, whole in its tooltip", async () => {
    listed();
    const dir = screen.getByText("/workspaces/planner");
    expect(dir.className.split(" ")).toEqual(expect.arrayContaining(["truncate", "font-mono"]));
    expect(screen.getByText("build-host").className.split(" ")).not.toContain("font-mono");
    expect((await tooltipOf(dir)).text).toBe("/workspaces/planner");
  });

  test("LV-52 the caption line holds the place at its left and the settings at its right, their words on the box's edges", () => {
    mount(
      <ComposerLines
        hint={HINT}
        place={{ kind: "listed", host: "build-host", dir: "/workspaces/planner" }}
        settings={<span>anthropic/opus</span>}
      />
    );
    const line = screen.getByText("build-host").closest('[data-slot="composer-caption"]');
    const settings = within(line as HTMLElement).getByText("anthropic/opus").parentElement;
    expect(settings?.className.split(" ")).toEqual(expect.arrayContaining(["ml-auto", "-mr-2"]));
  });

  test("LV-61 a session the live list no longer holds may have ended", () => {
    mount(<ComposerLines hint={HINT} place={{ kind: "unlisted" }} />);
    expect(screen.getByText("Not in the live session list — it may have ended.")).toBeDefined();
  });
});

const ROWS = [
  { id: "compact", label: "/compact", description: "Compact the session's context" },
  { id: "new", label: "/new", mark: "terminal only", description: "Start a new session" },
];

function mountList({
  rows = ROWS,
  notes,
  onPick = () => undefined,
}: {
  rows?: readonly TriggerRow[];
  notes?: readonly TriggerNote[];
  onPick?: (index: number) => void;
}) {
  mount(
    <TriggerList
      active={0}
      id="list"
      label="Slash commands"
      notes={notes}
      onHighlight={() => undefined}
      onPick={onPick}
      rows={rows}
    />
  );
}

describe("the composer's trigger list", () => {
  test("LV-43 a row shows the command and what it does, and the highlight is the active row", () => {
    mountList({});
    const row = within(screen.getByRole("listbox", { name: "Slash commands" })).getAllByRole(
      "option"
    )[0];
    within(row as HTMLElement).getByText("/compact");
    within(row as HTMLElement).getByText("Compact the session's context");
    expect(row?.getAttribute("aria-selected")).toBe("true");
    expect(row?.hasAttribute("data-highlighted")).toBe(true);
    expect(screen.getAllByRole("option")[1]?.hasAttribute("data-highlighted")).toBe(false);
  });

  test("LV-46 a command only the terminal runs is marked so", () => {
    mountList({});
    expect(screen.getAllByRole("option")[1]?.textContent).toBe(
      "/newStart a new sessionterminal only"
    );
  });

  test("LV-43 a click picks a row and keeps the caret in the box", () => {
    const onPick = mock((_index: number) => undefined);
    mountList({ onPick });
    const row = screen.getAllByRole("option")[1] as HTMLElement;
    // A cancelled press leaves the focus where it was: in the box.
    expect(fireEvent.mouseDown(row)).toBe(false);
    fireEvent.click(row);
    expect(onPick).toHaveBeenCalledWith(1);
  });

  test("LV-48 rows stand under their kinds' headings, and the notes under the rows", () => {
    mountList({
      rows: [
        { id: "a", label: "Planner", group: "Agents" },
        { id: "b", label: "Relay drops a reply", group: "Issues" },
        { id: "c", label: "Retry the relay", group: "Issues" },
      ],
      notes: [{ text: "Could not load references — Dispatch unreachable.", danger: true }],
    });
    const issues = screen.getByRole("group", { name: "Issues" });
    expect(
      within(issues)
        .getAllByRole("option")
        .map((row) => row.textContent)
    ).toEqual(["Relay drops a reply", "Retry the relay"]);
    expect(
      within(screen.getByRole("group", { name: "Agents" })).getAllByRole("option")
    ).toHaveLength(1);
    expect(
      screen.getByText("Could not load references — Dispatch unreachable.").className
    ).toContain("text-danger");
  });

  test("LV-49 a row's parts control lists its parts and picks nothing", () => {
    const onPick = mock((_index: number) => undefined);
    const onPress = mock(() => undefined);
    mountList({
      rows: [
        {
          id: "a",
          label: "Planner",
          group: "Agents",
          action: { label: "Documents", key: PARTS_KEY, onPress },
        },
      ],
      onPick,
    });
    fireEvent.click(screen.getByText("Documents"));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onPick).not.toHaveBeenCalled();
  });
});
