import { describe, expect, test } from "bun:test";
import type { ReactNode } from "react";

import { mount } from "../../../tests/mount";
import { settle } from "../../../tests/react";
import { Peek } from "./peek";
import { useRecordList } from "./use-record-list";

/** A list of two rows with the peek open on the first, as a list page draws it. */
function List({ onOpen, onPeek }: { onOpen: (id: string) => void; onPeek: () => void }) {
  useRecordList({ ids: ["AB-1", "AB-2"], peeked: "AB-1", onOpen, onPeek });
  return (
    <Peek context="AB-1" open={{ label: "Open issue" }} title="Ship the release">
      <p>Spec</p>
    </Peek>
  );
}

function draw(element: ReactNode) {
  const { container } = mount(element);
  const peek = container.querySelector<HTMLElement>('[aria-label="Peek"]');
  if (peek === null) throw new Error("no peek");
  return peek;
}

describe("Peek", () => {
  test("its bar holds the record's key and Close alone, and its foot one small outline Open with its key", () => {
    const peek = draw(<List onOpen={() => undefined} onPeek={() => undefined} />);
    const bar = peek.firstElementChild;
    expect(bar?.textContent).toBe("AB-1");
    expect(
      [...(bar?.querySelectorAll("button") ?? [])].map((b) => b.getAttribute("aria-label"))
    ).toEqual(["Close peek"]);
    const foot = peek.querySelector("[data-slot=pane-foot]");
    const buttons = [...(foot?.querySelectorAll("button") ?? [])];
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.querySelector("span")?.textContent).toBe("Open issue");
    expect(buttons[0]?.dataset.variant).toBe("outline");
    expect(buttons[0]?.dataset.size).toBe("sm");
    // Its key sits inside it, after the label, and nothing beside it.
    expect(buttons[0]?.querySelector("[data-slot=button-key]")?.textContent).toBe("O");
    expect(foot?.children).toHaveLength(1);
  });

  test("from 1280 px it is a column beside the list, not over it, so the list's rows end where it starts", () => {
    const peek = draw(<List onOpen={() => undefined} onPeek={() => undefined} />);
    const classes = peek.className.split(" ");
    expect(classes).toContain("xl:static");
    expect(classes).toContain("xl:shrink-0");
    expect(classes).toContain("w-120");
  });

  test("Open opens the row's page and Close closes the peek, through the list's commands", () => {
    const opened: string[] = [];
    let closed = 0;
    const peek = draw(
      <List
        onOpen={(id) => opened.push(id)}
        onPeek={() => {
          closed += 1;
        }}
      />
    );
    settle(() => peek.querySelector<HTMLButtonElement>("[data-slot=pane-foot] button")?.click());
    expect(opened).toEqual(["AB-1"]);
    settle(() => peek.querySelector<HTMLButtonElement>('button[aria-label="Close peek"]')?.click());
    expect(closed).toBe(1);
  });
});
