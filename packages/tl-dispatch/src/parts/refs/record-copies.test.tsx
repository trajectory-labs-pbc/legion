import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { headerEndClass } from "@legion/ui/lib/header-styles";
import { useNotices } from "@/stores/notices";
import { appKeymap } from "@/upstream/keys";
import { buildDispatchReference } from "@/upstream/routes";

import { press as pressOn } from "../../../tests/keymap";
import { mount } from "../../../tests/mount";
import { settle } from "../../../tests/react";
import { RecordCopies } from "./record-copies";

let copied: string[] = [];
let refuse = false;
const clipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");

beforeEach(() => {
  copied = [];
  refuse = false;
  useNotices.setState({ current: undefined });
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: (text: string) => {
        if (refuse) return Promise.reject(new Error("denied"));
        copied.push(text);
        return Promise.resolve();
      },
    },
  });
});

afterEach(() => {
  if (clipboard === undefined) Reflect.deleteProperty(navigator, "clipboard");
  else Object.defineProperty(navigator, "clipboard", clipboard);
});

const ISSUE = { kind: "issue", key: "ACME-12" } as const;

const buttons = (container: HTMLElement) =>
  [...container.querySelectorAll("button")].map((button) => button.getAttribute("aria-label"));

const button = (container: HTMLElement, name: string) => {
  const found = container.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`);
  if (found === null) throw new Error(`no ${name} button`);
  return found;
};

describe("RecordCopies", () => {
  test("draws only the copies its kind offers, and no key text", () => {
    const issue = mount(<RecordCopies id="ACME-12" reference={ISSUE} />);
    expect(buttons(issue.container)).toEqual(["Copy ID", "Copy reference"]);
    expect(issue.container.textContent).toBe("");
    issue.unmount();
    const agent = mount(<RecordCopies id="0f3a" title="planner" />);
    expect(buttons(agent.container)).toEqual(["Copy ID", "Copy title"]);
  });

  test("its buttons sit apart by the header end's gap, as the bar's other buttons do", () => {
    const { container } = mount(<RecordCopies id="0f3a" title="planner" />);
    const copies = container.querySelector("[data-slot=record-copies]");
    expect(copies?.className.split(" ")).toEqual(
      expect.arrayContaining(headerEndClass.split(" ").filter((name) => name.startsWith("gap-")))
    );
  });

  test("copies the link, the ID and the reference, and a toast says what it copied", async () => {
    const { container } = mount(
      <RecordCopies id="ACME-12" link="/issues/ACME-12" reference={ISSUE} />
    );
    settle(() => button(container, "Copy link").click());
    settle(() => button(container, "Copy ID").click());
    settle(() => button(container, "Copy reference").click());
    await settle(() => Promise.resolve());
    expect(copied).toEqual([
      new URL("/issues/ACME-12", window.location.origin).href,
      "ACME-12",
      buildDispatchReference(ISSUE),
    ]);
    expect(useNotices.getState().current).toMatchObject({
      text: "Copied reference",
      failed: false,
    });
  });

  test("keeps Linear's keys and upstream's: $mod+< the link, $mod+. and Shift+Y the ID, y the reference", async () => {
    mount(<RecordCopies id="ACME-12" link="/issues/ACME-12" reference={ISSUE} />);
    // Shift+, types `<`, which the engine matches.
    pressOn(appKeymap, "<", { ctrlKey: true, shiftKey: true });
    pressOn(appKeymap, ".", { ctrlKey: true });
    pressOn(appKeymap, "Y", { shiftKey: true });
    pressOn(appKeymap, "y");
    await settle(() => Promise.resolve());
    expect(copied).toEqual([
      new URL("/issues/ACME-12", window.location.origin).href,
      "ACME-12",
      "ACME-12",
      buildDispatchReference(ISSUE),
    ]);
  });

  test("a refused copy says so in a failure toast", async () => {
    refuse = true;
    const { container } = mount(<RecordCopies id="ACME-12" />);
    settle(() => button(container, "Copy ID").click());
    await settle(() => Promise.resolve());
    expect(useNotices.getState().current?.failed).toBe(true);
  });
});
