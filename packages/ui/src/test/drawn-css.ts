// Loads the CSS Tailwind generates for the document's classes, so a test reads a CSS-only rule
// through the computed style. The spacing is inline: happy-dom ignores the theme's layer.
// Preloaded (bunfig.toml), so its afterEach runs in every file.

import { afterEach } from "bun:test";
import { compile } from "@tailwindcss/node";

let tailwind: ReturnType<typeof compile> | undefined;

afterEach(() => {
  for (const style of document.head.querySelectorAll("style[data-test-css]")) style.remove();
});

/** Loads the CSS for every class now in the document, until the test ends. */
export async function loadDrawnCss(): Promise<void> {
  tailwind ??= compile('@theme inline { --spacing: 4px; }\n@import "tailwindcss/utilities";', {
    base: import.meta.dirname,
    onDependency: () => {},
  });
  const classes = [...document.querySelectorAll("[class]")].flatMap((node) => [...node.classList]);
  const style = document.createElement("style");
  style.dataset.testCss = "";
  style.textContent = (await tailwind).build(classes);
  document.head.append(style);
}
