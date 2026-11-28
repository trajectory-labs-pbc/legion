import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { appKeymap } from "@/upstream/keys";
import { buildDispatchReference } from "@/upstream/routes";

import { press as pressOn } from "../../../tests/keymap";
import { mount } from "../../../tests/mount";
import { settle } from "../../../tests/react";
import { RecordKey } from "./record-key";

let copied: string[] = [];
const clipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");

beforeEach(() => {
  copied = [];
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: (text: string) => {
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

function draw(withReference = true) {
  return mount(
    <RecordKey href="/issues/ACME-12" id="ACME-12" reference={withReference ? ISSUE : undefined} />
  );
}

const button = (container: HTMLElement, name: string) => {
  const found = container.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`);
  if (found === null) throw new Error(`no ${name} button`);
  return found;
};

describe("RecordKey", () => {
  test("shows the key and copies the link, the ID and the reference", async () => {
    const { container } = draw();
    expect(container.textContent).toContain("ACME-12");
    settle(() => button(container, "Copy link").click());
    settle(() => button(container, "Copy ID").click());
    settle(() => button(container, "Copy reference").click());
    await settle(() => Promise.resolve());
    expect(copied).toEqual([
      new URL("/issues/ACME-12", window.location.origin).href,
      "ACME-12",
      buildDispatchReference(ISSUE),
    ]);
  });

  test("$mod+. copies the ID and $mod+< the link, as Linear's keys do", async () => {
    draw();
    pressOn(appKeymap, ".", { ctrlKey: true });
    // Shift+, types `<`, which the engine matches.
    pressOn(appKeymap, "<", { ctrlKey: true, shiftKey: true });
    await settle(() => Promise.resolve());
    expect(copied).toEqual(["ACME-12", new URL("/issues/ACME-12", window.location.origin).href]);
  });

  test("a record with no reference shows no reference button", () => {
    const { container } = draw(false);
    expect(container.querySelector('button[aria-label="Copy reference"]')).toBeNull();
    expect(button(container, "Copy ID")).toBeDefined();
  });

  test("the button says what it copied", async () => {
    const { container } = draw();
    settle(() => button(container, "Copy ID").click());
    await settle(() => Promise.resolve());
    expect(container.querySelector('button[aria-label="Copied ID"]')).not.toBeNull();
  });
});
