import { afterEach, expect, test } from "bun:test";
import { screen, within } from "@testing-library/react";

import type { AgentRowFacts } from "@/data/agents";
import type { MachinePane, MachineWindow } from "@/data/machines";
import type { Agent } from "@/upstream/contract";
import { renderApp } from "../../../tests/app";
import { WindowDrawing } from "./window-drawing";

const THREE_PANES = "b05b,80x24,0,0[80x12,0,0,0,80x11,0,13{40x11,0,13,1,39x11,41,13,2}]";

function agent(sessionId: string, title: string): Agent {
  return {
    capabilities: [],
    dir: "/w",
    host: "box",
    last_activity: null,
    last_seen: Date.now(),
    machine_id: "box",
    open_asks: 0,
    roles: [],
    session_id: sessionId,
    state: "running",
    title,
  };
}

function row(session: Agent): AgentRowFacts {
  return {
    sessionId: session.session_id,
    name: session.title ?? session.session_id,
    group: "active",
    unresponsive: false,
    workingOn: "/w",
    role: "",
    dir: "/w",
    host: "box",
    lastActivity: new Date(),
    needsYou: 0,
  };
}

function pane(paneId: string, paneIndex: number, session: Agent, extra: Partial<MachinePane> = {}) {
  return { otherSessions: [], paneId, paneIndex, session, zoomed: false, ...extra };
}

const planner = agent("a".repeat(16), "Planner");
const reviewer = agent("b".repeat(16), "Reviewer");
const BY_ID = new Map([planner, reviewer].map((session) => [session.session_id, row(session)]));

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
});

function draw(window: MachineWindow, width?: number) {
  mounted.push(renderApp(<WindowDrawing byId={BY_ID} width={width} window={window} />));
  return screen.getByTestId("window-drawing");
}

const WINDOW: MachineWindow = {
  layout: THREE_PANES,
  panes: [pane("%0", 0, planner), pane("%1", 1, reviewer)],
  windowId: "@1",
  windowIndex: 0,
  windowName: "agents",
};

test("a window is drawn at its own aspect, each pane at the layout's place", () => {
  const drawing = draw(WINDOW, 1000);
  expect(drawing.dataset.drawn).toBe("layout");
  const layout = within(drawing).getByTestId("window-layout");
  expect(layout.style.aspectRatio).toBe(`${80 / 48} / 1`);
  const [upper, left, lower] = within(drawing).getAllByTestId("window-pane") as HTMLElement[];
  // Each pane reaches the middle of the layout's divider, then stops 1 px short of it: the line
  // between two panes is 2 px going down and going across, whatever the cells' shape.
  expect(lower?.style.left).toBe(`calc(${(40.5 / 80) * 100}% + 1px)`);
  expect(lower?.style.top).toBe(`calc(${(12.5 / 24) * 100}% + 1px)`);
  expect(lower?.style.right).toBe("0%");
  expect(lower?.style.bottom).toBe("0%");
  expect(left?.style.right).toBe(`calc(${(39.5 / 80) * 100}% + 1px)`);
  expect(upper?.style.bottom).toBe(`calc(${(11.5 / 24) * 100}% + 1px)`);
  expect([upper?.style.left, upper?.style.top, upper?.style.right]).toEqual(["0%", "0%", "0%"]);
});

test("a pane box too narrow to read draws the window as a list, and says why", () => {
  const drawing = draw(WINDOW, 150);
  expect(drawing.dataset.drawn).toBe("list");
  expect(within(drawing).getByTestId("window-pane-list").dataset.reason).toBe("panes-too-small");
  const rows = within(drawing).getAllByTestId("window-pane-row");
  expect(rows.map((item) => item.dataset.pane)).toEqual(["%0", "%1", "%2"]);
});

test("a window with no layout, and one whose layout will not read, are lists with their reasons", () => {
  const none = draw({ ...WINDOW, layout: undefined }, 1000);
  expect(within(none).getByTestId("window-pane-list").dataset.reason).toBe("no-layout");
  for (const view of mounted.splice(0)) view.unmount();
  const broken = draw({ ...WINDOW, layout: "not a layout" }, 1000);
  expect(within(broken).getByTestId("window-pane-list").dataset.reason).toBe("unreadable-layout");
});

test("a pane with no session takes its index from the layout's order and the window's base", () => {
  const drawing = draw(
    { ...WINDOW, panes: [pane("%0", 1, planner), pane("%1", 2, reviewer)] },
    1000
  );
  const empty = within(drawing).getAllByTestId("window-pane")[2] as HTMLElement;
  expect(empty.dataset.paneIndex).toBe("3");
  expect(empty.textContent).toContain("No agent");
});

test("a zoomed pane is marked, and a pane two sessions name says how many", () => {
  const drawing = draw(
    { ...WINDOW, panes: [pane("%0", 0, planner, { zoomed: true, otherSessions: [reviewer] })] },
    1000
  );
  expect(within(drawing).getByTestId("window-pane-zoomed")).toBeTruthy();
  const others = within(drawing).getByTestId("window-pane-others");
  expect(others.textContent).toBe("1 other session names this pane");
  expect(others.getAttribute("title")).toBe("Other sessions naming this pane: Reviewer");
});

test("a pane the drawn layout does not name is named under the window", () => {
  const drawing = draw({ ...WINDOW, panes: [...WINDOW.panes, pane("%9", 3, reviewer)] }, 1000);
  const unnamed = within(drawing).getAllByTestId("window-unnamed-pane-row");
  expect(unnamed.map((item) => item.dataset.pane)).toEqual(["%9"]);
});
