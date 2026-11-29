import { describe, expect, test } from "bun:test";

import type { AgentStreamCommand } from "@/upstream/contract";
import { mount } from "../../tests/mount";
import { settle } from "../../tests/react";
import { matchingCommands, pickCommand, slashAtCaret, useSlashCommands } from "./slash-commands";

const COMMANDS: AgentStreamCommand[] = [
  { name: "compact", description: "Compact the session's context", source: "builtin" },
  { name: "new", description: "Start a new session", source: "builtin", terminalOnly: true },
  { name: "jobs", description: "Show background jobs", source: "builtin" },
  { name: "recompile", source: "prompt" },
  {
    name: "skill:asd-ste100",
    description: "Write in Simplified Technical English",
    source: "skill",
  },
];

const labels = (query: string) => matchingCommands(COMMANDS, query).map((row) => row.label);

describe("matchingCommands", () => {
  test("LV-43 lists the session's commands, filtered as typed, names that start with it first", () => {
    expect(labels("comp")).toEqual(["/compact", "/recompile"]);
    expect(matchingCommands(COMMANDS, "asd")[0]?.description).toBe(
      "Write in Simplified Technical English"
    );
  });

  test("LV-43 shows fifty of hundreds, and a name listed twice once", () => {
    const many = Array.from({ length: 300 }, (_, index) => ({
      name: `skill:s${String(index).padStart(3, "0")}`,
      source: "skill" as const,
    }));
    expect(matchingCommands(many, "")).toHaveLength(50);
    expect(
      matchingCommands([...COMMANDS, COMMANDS[0] as AgentStreamCommand], "compact")
    ).toHaveLength(1);
  });

  test("LV-46 commands only the terminal runs come last, marked", () => {
    const rows = matchingCommands(COMMANDS, "");
    expect(rows.map((row) => row.label)).toEqual([
      "/compact",
      "/jobs",
      "/recompile",
      "/skill:asd-ste100",
      "/new",
    ]);
    expect(rows.at(-1)?.terminalOnly).toBe(true);
  });
});

describe("slashAtCaret", () => {
  const at = (text: string) => slashAtCaret(text, text.length);

  test("LV-44 opens at the start, after a space and after a line break", () => {
    expect(at("/")).toEqual({ offset: 0, end: 1, query: "" });
    expect(at("please read /asd")).toEqual({ offset: 12, end: 16, query: "asd" });
    expect(at("please read\n/")).toEqual({ offset: 12, end: 13, query: "" });
  });

  test("LV-44 never inside a word", () => {
    expect(at("please read/asd")).toBeNull();
    expect(at("docs/asd")).toBeNull();
  });
});

describe("pickCommand", () => {
  test("LV-45 a pick at the start writes /name and a space", () => {
    const text = "/skil";
    expect(pickCommand(text, { offset: 0, end: 5, query: "skil" }, "skill:asd-ste100")).toEqual({
      text: "/skill:asd-ste100 ",
      caret: 18,
    });
  });

  test("LV-45 a pick inside a sentence writes the bare name, and keeps what follows", () => {
    const text = "please read /asd before you start";
    const token = slashAtCaret(text, "please read /asd".length);
    if (token === null) throw new Error("no token");
    expect(pickCommand(text, token, "skill:asd-ste100")).toEqual({
      text: "please read asd-ste100 before you start",
      caret: "please read asd-ste100".length,
    });
  });
});

describe("useSlashCommands", () => {
  function mountList(text: string, commands: AgentStreamCommand[] | undefined) {
    let list: ReturnType<typeof useSlashCommands> | undefined;
    function Probe() {
      list = useSlashCommands({ text, caret: text.length, commands });
      return null;
    }
    mount(<Probe />);
    return () => {
      if (list === undefined) throw new Error("the list is not drawn");
      return list;
    };
  }

  test("LV-51 the arrows move the highlight, Enter or Tab takes it", async () => {
    const list = mountList("/", COMMANDS);
    expect(list().open).toBe(true);
    await settle(async () => {
      expect(list().press("ArrowDown")).toBe(true);
    });
    expect(list().active).toBe(1);
    expect(list().press("Enter")).toEqual({ text: "/jobs ", caret: 6 });
    expect(list().press("Tab")).toEqual({ text: "/jobs ", caret: 6 });
    // Up from the first row wraps to the last.
    await settle(async () => {
      list().press("ArrowUp");
    });
    await settle(async () => {
      list().press("ArrowUp");
    });
    expect(list().active).toBe(4);
  });

  test("LV-51 Escape closes the list, and then the box's keys are its own", async () => {
    const list = mountList("/rec", COMMANDS);
    await settle(async () => {
      expect(list().press("Escape")).toBe(true);
    });
    expect(list().open).toBe(false);
    expect(list().press("Enter")).toBe(false);
  });

  test("LV-47 no list for a session that sent none", () => {
    const list = mountList("/", undefined);
    expect(list().open).toBe(false);
    expect(list().press("Enter")).toBe(false);
  });
});
