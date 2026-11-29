import { describe, expect, test } from "bun:test";
import { QueryClientProvider } from "@tanstack/react-query";
import { waitFor } from "@testing-library/react";

import type { Agent } from "@/upstream/contract";
import { mount } from "../../tests/mount";
import { answerReads, json } from "../../tests/network";
import { settle, sleep } from "../../tests/react";
import { signedInClient } from "../../tests/writes";
import type { DraftPick } from "./draft-picks";
import { referenceNotes, referenceRows, useReferencePicker } from "./reference-picker";

const SOON = { timeout: 2_000 };

const planner: Agent = {
  capabilities: [],
  dir: "/workspaces/planner",
  host: "build-host",
  last_activity: new Date().toISOString(),
  last_seen: Date.now(),
  machine_id: "build-host",
  open_asks: 0,
  roles: [],
  session_id: "planner-session",
  state: "running",
  title: "Planner",
};

const shot = {
  created_at: "2026-11-01T00:00:00Z",
  created_by: { id: "alice@example.com", kind: "user" },
  id: "artifact-shot",
  issue_key: null,
  kind: "image",
  name: "shot.png",
  primary: false,
  project: "",
  ref_key: "agent/planner-session/shot-png",
  session_id: "planner-session",
  slug: "shot-png",
  versions: [],
};

/** The picker over `text` with the caret at its end, with the registry, the people and the
 *  planner's documents answered, and a search that finds nothing. */
function mountPicker(text: string, picks: readonly DraftPick[] = []) {
  answerReads(["/api/v1/agents"], () => json([planner]));
  answerReads(["/api/v1/users"], () => json({ users: [{ login: "alice" }] }));
  answerReads(["/api/v1/agents/planner-session/artifacts"], () => json([shot]));
  answerReads(["/api/v1/search/results"], () => json({ results: [] }));
  let picker: ReturnType<typeof useReferencePicker> | undefined;
  function Probe() {
    picker = useReferencePicker({ text, caret: text.length, picks });
    return null;
  }
  mount(
    <QueryClientProvider client={signedInClient()}>
      <Probe />
    </QueryClientProvider>
  );
  return () => {
    if (picker === undefined) throw new Error("the picker is not drawn");
    return picker;
  };
}

/** Lets the picker's search debounce run out inside act, so no update lands after the test. */
const settleSearch = () => settle(() => sleep(200));

const labels = (picker: ReturnType<typeof useReferencePicker>) =>
  picker.rows.map((row) => `${row.group}: ${row.label}`);

describe("referenceRows", () => {
  test("LV-48 the rows run in the door's order, each under its kind's heading", () => {
    const row = (id: string, kind: "agent" | "issue") => ({
      id,
      kind,
      label: id,
      detail: "",
      reference: `dispatch://${id}`,
    });
    expect(
      referenceRows({
        groups: [
          { kind: "agent", heading: "Agents", rows: [row("a", "agent")] },
          { kind: "issue", heading: "Issues", rows: [row("b", "issue"), row("c", "issue")] },
        ],
      }).map((one) => `${one.group}: ${one.id}`)
    ).toEqual(["Agents: a", "Issues: b", "Issues: c"]);
  });
});

describe("referenceNotes", () => {
  const quiet = { instruction: undefined, partsNote: undefined } as const;

  test("LV-48 a list with no rows says so, but never while the agent list refills", () => {
    expect(referenceNotes({ ...quiet, parties: "listed", state: "empty" })).toEqual([
      { text: "No reference matches.", danger: false },
    ]);
    expect(
      referenceNotes({ ...quiet, parties: "refilling", state: "empty" }).map((note) => note.text)
    ).not.toContain("No reference matches.");
    expect(referenceNotes({ ...quiet, parties: "unreachable", state: "empty" })).toEqual([
      { text: "Could not load live agents — Envoy listener unreachable.", danger: true },
    ]);
  });
});

describe("useReferencePicker", () => {
  test("LV-48 @, # and [[ each open the picker, and say what two more letters search", async () => {
    for (const door of ["@", "#", "[["]) {
      const picker = mountPicker(`ask ${door}`);
      expect(picker().open).toBe(true);
      expect(picker().notes[0]?.text).toBe(
        "Type two characters to search issues, documents, asks, comments and messages."
      );
    }
    expect(mountPicker("ask@")().open).toBe(false);
    await settleSearch();
  });

  test("LV-50 a picked agent reads as its name in the box, and holds its mention for the send", async () => {
    const picker = mountPicker("ask @pl");
    await waitFor(() => expect(labels(picker())).toEqual(["Agents: Planner"]), SOON);
    expect(picker().press("Enter")).toEqual({
      text: "ask @Planner ",
      caret: "ask @Planner ".length,
      pick: { shown: "@Planner", written: "[@Planner](dispatch://agent/planner-session)" },
    });
    await settleSearch();
  });

  test("LV-50 the picker never opens over a name it has written", async () => {
    const written = "[@Planner](dispatch://agent/planner-session)";
    const picker = mountPicker("ask @Planner", [{ shown: "@Planner", written }]);
    const typed = mountPicker("ask @Planner");
    await waitFor(() => expect(labels(typed())).toEqual(["Agents: Planner"]), SOON);
    expect(picker().open).toBe(false);
    await settleSearch();
  });

  test("LV-50 in a link's address, a pick writes the bare address", async () => {
    const picker = mountPicker("ask [the planner](@pl");
    await waitFor(() => expect(labels(picker())).toEqual(["Agents: Planner"]), SOON);
    expect(picker().pick(0)?.text).toBe("ask [the planner](dispatch://agent/planner-session");
    await settleSearch();
  });

  test("LV-49 ArrowRight lists an agent's documents, and ArrowLeft closes them", async () => {
    const picker = mountPicker("ask @pl");
    await waitFor(() => expect(picker().rows[0]?.parts).toBe("Documents"), SOON);
    await settle(async () => {
      expect(picker().press("ArrowRight")).toBe(true);
    });
    await waitFor(
      () => expect(labels(picker())).toEqual(["Agents: Planner", "Documents: shot.png"]),
      SOON
    );
    await settle(async () => {
      expect(picker().press("ArrowLeft")).toBe(true);
    });
    expect(labels(picker())).toEqual(["Agents: Planner"]);
    await settleSearch();
  });

  test("LV-51 Escape closes the picker, and then the box's keys are its own", async () => {
    const picker = mountPicker("ask @pl");
    await waitFor(() => expect(picker().rows).toHaveLength(1), SOON);
    await settle(async () => {
      expect(picker().press("Escape")).toBe(true);
    });
    expect(picker().open).toBe(false);
    expect(picker().press("Enter")).toBe(false);
    await settleSearch();
  });
});
