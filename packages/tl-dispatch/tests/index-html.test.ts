import { afterEach, expect, spyOn, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { PACKAGE_ROOT, UPSTREAM_WEB } from "./source";

const RELOADS_KEY = "dispatch.chunk-reloads";

const page = new DOMParser().parseFromString(
  readFileSync(join(PACKAGE_ROOT, "index.html"), "utf8"),
  "text/html"
);

/** The one script of `index.html` the page runs before any of the app's code. */
function inlineScript(): string {
  const scripts = [...page.querySelectorAll("script:not([src])")];
  if (scripts.length !== 1) throw new Error(`index.html has ${scripts.length} inline scripts`);
  return scripts[0]?.textContent ?? "";
}

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0).reverse()) cleanup();
});

/** Runs the inline script on this window, and takes its listeners away after the test. */
function runInlineScript(): void {
  const added = spyOn(window, "addEventListener");
  try {
    new Function(inlineScript())();
    // Read before the restore, which forgets the calls.
    for (const [type, listener, options] of added.mock.calls) {
      cleanups.push(() => window.removeEventListener(type, listener, options));
    }
  } finally {
    added.mockRestore();
  }
}

/** A script element of the page whose load failed. */
function failedScript(src: string): void {
  const script = document.createElement("script");
  // A type the browser does not run, so nothing loads it.
  script.type = "application/json";
  script.src = src;
  document.head.append(script);
  cleanups.push(() => script.remove());
  script.dispatchEvent(new Event("error"));
}

test("SHL-39 an asset of this build that fails to load reloads the page before the app runs, three times at most", () => {
  // The app's modules, once a test loads them, install their own recovery for the whole run.
  Reflect.deleteProperty(window, "__dispatchChunkFailed");
  window.sessionStorage.removeItem(RELOADS_KEY);
  const reload = spyOn(window.location, "reload").mockImplementation(() => undefined);
  cleanups.push(() => {
    reload.mockRestore();
    window.sessionStorage.removeItem(RELOADS_KEY);
  });
  runInlineScript();
  failedScript("https://elsewhere.example/assets/index-old.js");
  expect(reload).not.toHaveBeenCalled();
  const ours = `${window.location.origin}/assets/index-old.js`;
  failedScript(ours);
  expect(reload).toHaveBeenCalledTimes(1);
  // Each reload spends one of the recovery reloads that the app's own recovery also counts.
  expect(JSON.parse(window.sessionStorage.getItem(RELOADS_KEY) ?? "[]")).toHaveLength(1);
  // A page whose assets fail on every load stops after three reloads in five minutes.
  for (let failures = 0; failures < 3; failures += 1) failedScript(ours);
  expect(reload).toHaveBeenCalledTimes(3);
});

test("SHL-61 once the app's own recovery is in place, a failed asset goes to it and the script reloads nothing", () => {
  const reload = spyOn(window.location, "reload").mockImplementation(() => undefined);
  let failed = 0;
  Object.assign(window, { __dispatchChunkFailed: () => (failed += 1) });
  cleanups.push(() => {
    reload.mockRestore();
    Reflect.deleteProperty(window, "__dispatchChunkFailed");
  });
  runInlineScript();
  failedScript(`${window.location.origin}/assets/index-old.js`);
  expect(failed).toBe(1);
  expect(reload).not.toHaveBeenCalled();
});

test("SHL-67 the page names upstream's web app manifest and touch icon, which its public folder holds", () => {
  const named = ["manifest", "apple-touch-icon"].map(
    (rel) => page.querySelector(`link[rel="${rel}"]`)?.getAttribute("href") ?? ""
  );
  expect(named).toEqual(["/manifest.webmanifest", "/icons/apple-touch-icon.png"]);
  for (const path of named) {
    expect(existsSync(join(UPSTREAM_WEB, "../public", path))).toBe(true);
  }
});
