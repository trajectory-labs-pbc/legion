import { expect } from "bun:test";
import { act } from "@testing-library/react";
import { type ComponentType, createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

// Testing Library is the one render harness, cleaned up after each test; `settle` runs a change
// inside React's `act`, so the renders it causes land before the next line.
export { act as settle, render } from "@testing-library/react";

/** Waits `ms` inside React's `act`, so timers and the renders they cause land first. */
export const sleep = (ms: number) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

/** The shapes `Icon` draws, to compare with an `svg`'s `innerHTML`: a test names the meaning, not a glyph. */
export function shapesOf(Icon: ComponentType): string {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(createElement(Icon));
  return host.querySelector("svg")?.innerHTML ?? "";
}

/** Moves a mouse onto `element`, or off it with `leave`. */
export function hover(element: Element, leave = false): void {
  act(() => {
    const [pointer, mouse] = leave
      ? ["pointerleave", "mouseleave"]
      : ["pointerenter", "mouseenter"];
    element.dispatchEvent(new PointerEvent(pointer, { bubbles: true, pointerType: "mouse" }));
    element.dispatchEvent(new MouseEvent(mouse, { bubbles: true }));
    if (!leave) element.dispatchEvent(new MouseEvent("mousemove", { bubbles: true }));
  });
}

/** Hovers `element` past the tooltip's delay, and gives the open tooltip; the mouse stays. */
export async function hoverTooltip(element: Element): Promise<Element | null> {
  hover(element);
  await sleep(700);
  return document.querySelector('[data-slot="tooltip-content"]');
}

/** The tooltip a hover on `element` opens: its side, its text and its key chips. The mouse leaves after. */
export async function tooltipOf(element: Element) {
  const popup = await hoverTooltip(element);
  const shown = {
    side: popup?.getAttribute("data-side"),
    text: popup?.textContent,
    keys: [...(popup?.querySelectorAll("kbd") ?? [])].map((kbd) => kbd.textContent),
  };
  hover(element, true);
  return shown;
}

/**
 * The names of a row's buttons, `skip` excepted, each held to be an icon button whose tooltip says
 * its name (and its key chips).
 */
export async function iconButtonNames(
  row: Element | null | undefined,
  skip: (button: HTMLButtonElement) => boolean = () => false
): Promise<string[]> {
  const names: string[] = [];
  for (const button of row?.querySelectorAll("button") ?? []) {
    if (skip(button)) continue;
    const name = button.getAttribute("aria-label") ?? "";
    expect(name).not.toBe("");
    expect(button.textContent).toBe("");
    expect(button.querySelector("svg")).not.toBeNull();
    const tooltip = await tooltipOf(button);
    expect(tooltip.text).toBe(`${name}${tooltip.keys.join("")}`);
    names.push(name);
  }
  return names;
}
