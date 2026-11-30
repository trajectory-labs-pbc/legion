import { Text } from "@legion/ui/components/text";
import { cn } from "@legion/ui/lib/utils";
import { type ReactNode, useEffect, useMemo, useState } from "react";

import type { AgentRowFacts } from "@/data/agents";
import {
  type MachinePane,
  type MachineWindow,
  parseTmuxLayout,
  type TmuxLayout,
  type TmuxLayoutPane,
} from "@/data/machines";
import { StateMark } from "@/parts/agent-state";
import { AgentLink } from "@/parts/refs";

/** The width a short session name needs beside its state glyph. */
const MIN_PANE_WIDTH_PX = 96;

/** A list row's height: under it a pane holds no line of text. */
const MIN_PANE_HEIGHT_PX = 42;

/** A terminal cell is about twice as tall as it is wide, so `C` columns and `R` rows draw at
 *  `width × 2R / C`. */
const CELL_ASPECT = 2;

/** Half the width of the line between two panes. The layout's divider is one cell, which is
 *  twice as tall as it is wide, so drawn at its cells it is thicker going across than going down;
 *  each pane reaches the divider's middle and stops this far from it, so every line is one width. */
const DIVIDER_HALF_PX = 1;

/** Where a pane's edge sits, `from` cells along a side of `total`: the window's own edge, or the
 *  middle of the divider there, less half the line. */
const paneEdge = (from: number, total: number): string =>
  from <= 0 ? "0%" : `calc(${(from / total) * 100}% + ${DIVIDER_HALF_PX}px)`;

/** The width laid out at until the drawing has measured itself: a laptop's. */
const ASSUMED_WIDTH_PX = 1440;

/** Why a window is a list of its panes rather than a drawing. */
type ListReason = "no-layout" | "panes-too-small" | "unreadable-layout";

const LIST_REASON_TEXT: Record<ListReason, string> = {
  "no-layout": "This window reported no layout, so its panes are listed by pane index instead.",
  "panes-too-small":
    "A pane of this window would be too small to read at this width, so its panes are listed in layout order instead.",
  "unreadable-layout":
    "This window's layout could not be read, so its panes are listed by pane index instead.",
};

/** Each session reports the layout it last read, so a pane split off after that reading is in no
 *  cell of the layout the window is drawn from: the page names its session below the window. */
const UNNAMED_PANES_TEXT =
  "This window holds a pane the layout it was drawn from does not name, so the session in that pane is named here rather than above. Each session reports the layout it last read, and a pane split off after that reading is in no cell of it.";

/** The words each group's state reads as in a pane. */
const STATE_WORDS: Record<AgentRowFacts["group"], string> = {
  "needs-you": "Needs you",
  active: "Active",
  idle: "Idle",
  quiet: "Quiet",
};

/** The box's own width, or undefined until it is measured; a test passes `width` instead. */
function useMeasuredWidth(node: HTMLElement | null): number | undefined {
  const [width, setWidth] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (node === null) return;
    const measure = () => {
      const measured = node.getBoundingClientRect().width;
      setWidth(measured > 0 ? measured : undefined);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  return width;
}

/** Whether any pane would be drawn too small to hold a name and a state. */
function panesTooSmall(layout: TmuxLayout, width: number): boolean {
  const height = (width * CELL_ASPECT * layout.root.height) / layout.root.width;
  return layout.panes.some(
    (pane) =>
      (pane.width / layout.root.width) * width < MIN_PANE_WIDTH_PX ||
      (pane.height / layout.root.height) * height < MIN_PANE_HEIGHT_PX
  );
}

/** What a window comes to at a width: the layout to draw, or why its panes are listed. A listed
 *  window keeps a layout the parser read, so its list is in layout order. */
function windowShape(
  reported: string | undefined,
  layout: TmuxLayout | undefined,
  width: number
): { layout: TmuxLayout; reason: undefined } | { layout?: TmuxLayout; reason: ListReason } {
  if (reported === undefined) return { reason: "no-layout" };
  if (layout === undefined) return { reason: "unreadable-layout" };
  if (panesTooSmall(layout, width)) return { layout, reason: "panes-too-small" };
  return { layout, reason: undefined };
}

interface DrawnPane {
  readonly cell: TmuxLayoutPane;
  readonly pane: MachinePane | undefined;
  readonly paneIndex: number;
}

/** The layout's panes in its order, each with its index. A layout names its panes in index order
 *  with no index of its own, so a pane no session named takes its place in that order, shifted by
 *  the window's base index, which the first pane the model knows gives. */
function drawnPanes(layout: TmuxLayout, panes: ReadonlyMap<string, MachinePane>): DrawnPane[] {
  let shift = 0;
  for (const [position, cell] of layout.panes.entries()) {
    const known = panes.get(cell.paneId);
    if (known !== undefined) {
      shift = known.paneIndex - position;
      break;
    }
  }
  return layout.panes.map((cell, position) => {
    const pane = panes.get(cell.paneId);
    return { cell, pane, paneIndex: pane?.paneIndex ?? position + shift };
  });
}

/** What one pane says: the session in it, with its state, else that it holds none. */
function PaneBody({
  pane,
  paneIndex,
  byId,
  compact,
}: {
  pane: MachinePane | undefined;
  paneIndex: number;
  byId: ReadonlyMap<string, AgentRowFacts>;
  compact: boolean;
}): ReactNode {
  if (pane === undefined) {
    return (
      <>
        <Text size="caption" weight="medium">
          Pane {paneIndex}
        </Text>
        <Text size="caption" tone="muted">
          No agent
        </Text>
      </>
    );
  }
  const row = byId.get(pane.session.session_id);
  const others = pane.otherSessions.map(
    (other) => byId.get(other.session_id)?.name ?? other.title ?? other.session_id
  );
  return (
    <>
      <AgentLink
        className="flex min-w-0 items-center gap-1.5 hover:underline"
        sessionId={pane.session.session_id}
      >
        {row === undefined ? null : <StateMark agent={row} />}
        <Text className="truncate" size="caption" weight="medium">
          {row?.name ?? pane.session.title ?? pane.session.session_id}
        </Text>
      </AgentLink>
      {row === undefined ? null : (
        <Text data-state={row.group} data-testid="window-pane-state" size="caption" tone="muted">
          {STATE_WORDS[row.group]}
        </Text>
      )}
      {pane.zoomed ? (
        <Text data-testid="window-pane-zoomed" size="caption" tone="muted">
          Zoomed
        </Text>
      ) : null}
      {others.length === 0 ? null : (
        // The box draws one session; the others are named in the tooltip.
        <Text
          data-testid="window-pane-others"
          size="caption"
          title={`Other sessions naming this pane: ${others.join(", ")}`}
          tone="muted"
        >
          {others.length === 1
            ? "1 other session names this pane"
            : `${others.length} other sessions name this pane`}
        </Text>
      )}
      {compact ? (
        <Text size="caption" tone="muted">
          Pane {paneIndex}
        </Text>
      ) : null}
    </>
  );
}

/** One pane as a row of a list, for a window that is not drawn and for the panes a drawing's
 *  layout leaves out. */
function PaneRows({
  rows,
  byId,
  testId,
}: {
  rows: readonly { paneId: string; pane: MachinePane | undefined; paneIndex: number }[];
  byId: ReadonlyMap<string, AgentRowFacts>;
  testId: string;
}): ReactNode {
  return (
    <ol className="flex flex-col gap-1">
      {rows.map((row) => (
        <li
          className={cn(
            "flex min-h-row flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-row-pad py-1.5",
            row.pane === undefined ? "bg-muted" : "bg-secondary"
          )}
          data-agent={row.pane?.session.session_id}
          data-pane={row.paneId}
          data-pane-index={row.paneIndex}
          data-testid={testId}
          key={row.paneId}
        >
          <PaneBody byId={byId} compact pane={row.pane} paneIndex={row.paneIndex} />
        </li>
      ))}
    </ol>
  );
}

/**
 * One tmux window, drawn: a box at the window's own aspect, holding one rectangle per pane at the
 * percentages its layout gives. The line between two panes stands where the layout's one-cell
 * divider does, at one width each way, so the proportions are the layout's alone. A window whose panes would be too small to
 * read, or whose layout is absent or unreadable, is a list of its panes with the reason; a pane
 * the layout does not name is listed under the window either way.
 */
export function WindowDrawing({
  window: shown,
  byId,
  width,
}: {
  window: MachineWindow;
  /** The machine's sessions by id, for each pane's name and state. */
  byId: ReadonlyMap<string, AgentRowFacts>;
  /** The width to lay out at in place of the measured one, for a test. */
  width?: number;
}): ReactNode {
  const [box, setBox] = useState<HTMLElement | null>(null);
  const measured = useMeasuredWidth(box);
  const drawnWidth = width ?? measured ?? ASSUMED_WIDTH_PX;
  const layout = useMemo(() => {
    const parsed = shown.layout === undefined ? undefined : parseTmuxLayout(shown.layout);
    // A root with no size would draw a box of NaNs, so it reads as a layout the parser refused.
    return parsed !== undefined && parsed.root.width > 0 && parsed.root.height > 0
      ? parsed
      : undefined;
  }, [shown.layout]);
  const panes = useMemo(
    () => new Map(shown.panes.map((pane) => [pane.paneId, pane])),
    [shown.panes]
  );
  const shape = windowShape(shown.layout, layout, drawnWidth);
  const named = new Set(layout?.panes.map((cell) => cell.paneId));
  const outside = layout === undefined ? [] : shown.panes.filter((pane) => !named.has(pane.paneId));

  return (
    <section
      aria-label={`Window ${shown.windowIndex}: ${shown.windowName}`}
      className="flex flex-col gap-2"
      data-drawn={shape.reason === undefined ? "layout" : "list"}
      data-testid="window-drawing"
      data-window={shown.windowId}
      ref={setBox}
    >
      {shape.reason === undefined ? (
        <div
          className="relative w-full overflow-hidden rounded-md bg-border"
          data-testid="window-layout"
          style={{
            aspectRatio: shape.layout.root.width / (CELL_ASPECT * shape.layout.root.height),
          }}
        >
          {drawnPanes(shape.layout, panes).map(({ cell, pane, paneIndex }) => (
            <div
              className={cn(
                "absolute flex flex-col items-start gap-1 overflow-hidden p-2",
                pane === undefined ? "bg-muted" : "bg-card"
              )}
              data-agent={pane?.session.session_id}
              data-pane={cell.paneId}
              data-pane-index={paneIndex}
              data-testid="window-pane"
              key={cell.paneId}
              style={{
                left: paneEdge(cell.x - 0.5, shape.layout.root.width),
                top: paneEdge(cell.y - 0.5, shape.layout.root.height),
                right: paneEdge(
                  shape.layout.root.width - (cell.x + cell.width + 0.5),
                  shape.layout.root.width
                ),
                bottom: paneEdge(
                  shape.layout.root.height - (cell.y + cell.height + 0.5),
                  shape.layout.root.height
                ),
              }}
            >
              <PaneBody byId={byId} compact={false} pane={pane} paneIndex={paneIndex} />
            </div>
          ))}
        </div>
      ) : (
        <div
          className="flex flex-col gap-2"
          data-reason={shape.reason}
          data-testid="window-pane-list"
        >
          <Text render={<p />} size="caption" tone="muted">
            {LIST_REASON_TEXT[shape.reason]}
          </Text>
          <PaneRows
            byId={byId}
            rows={
              shape.layout === undefined
                ? shown.panes.map((pane) => ({
                    pane,
                    paneId: pane.paneId,
                    paneIndex: pane.paneIndex,
                  }))
                : drawnPanes(shape.layout, panes).map((row) => ({
                    ...row,
                    paneId: row.cell.paneId,
                  }))
            }
            testId="window-pane-row"
          />
        </div>
      )}
      {outside.length === 0 ? null : (
        <div className="flex flex-col gap-2" data-testid="window-unnamed-panes">
          <Text render={<p />} size="caption" tone="muted">
            {UNNAMED_PANES_TEXT}
          </Text>
          <PaneRows
            byId={byId}
            rows={outside.map((pane) => ({ pane, paneId: pane.paneId, paneIndex: pane.paneIndex }))}
            testId="window-unnamed-pane-row"
          />
        </div>
      )}
    </section>
  );
}
