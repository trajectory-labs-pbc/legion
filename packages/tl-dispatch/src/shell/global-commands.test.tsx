import { afterEach, describe, expect, test } from "bun:test";
import { APP_CONTEXTS, appCatalog } from "@/commands/app-catalog";
import { UNDER_OVERLAY } from "@/commands/bindings";
import { SearchBox } from "@/parts/search-box";
import { useFlags } from "@/stores/flags";
import { appKeymap } from "@/upstream/keys";
import { press as pressOn } from "../../tests/keymap";
import { openAppLayer } from "../../tests/layers";
import { render, settle } from "../../tests/react";
import { type GlobalActions, useGlobalCommands } from "./global-commands";

function Harness({ actions }: { actions: GlobalActions }) {
  useGlobalCommands(actions);
  return null;
}

function setup(overrides: Partial<GlobalActions> = {}) {
  const calls: string[] = [];
  const log = (name: string) => () => calls.push(name);
  const actions: GlobalActions = {
    openSearch: log("search"),
    toggleShortcuts: log("shortcuts"),
    createIssue: log("create"),
    goTo: (destination) => calls.push(`go ${destination}`),
    openDocuments: undefined,
    openAnswers: log("answers"),
    openMachineLogins: log("machine logins"),
    signOut: log("sign out"),
    toggleInboxDrawer: log("inbox drawer"),
    toggleSidebar: log("sidebar"),
    toggleMargin: { label: "Toggle margin", run: log("margin") },
    openFlags: log("flags"),
    ...overrides,
  };
  const view = render(<Harness actions={actions} />);
  mounted.push(view);
  return {
    calls,
    rerender: (next: Partial<GlobalActions>) =>
      view.rerender(<Harness actions={{ ...actions, ...next }} />),
  };
}

/** A page's search box. */
function Box() {
  return <SearchBox label="Search" onLeave={() => {}} onType={() => {}} placeholder="" text="" />;
}

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
});

const press = (key: string, init: KeyboardEventInit = {}) =>
  settle(() => {
    appKeymap.handleKeyDown(new KeyboardEvent("keydown", { key, cancelable: true, ...init }));
  });

const globalBindings = () =>
  appKeymap
    .describe()
    .filter((binding) => binding.scope === "global" && !binding.id.endsWith(UNDER_OVERLAY));

describe("the shell's global commands", () => {
  // The catalog's keys are upstream's shell keys and the frame's own (`upstream-keys.test.ts`).
  test("bind the catalog's global keys and no other", () => {
    setup();
    const ours = globalBindings().flatMap((binding) => binding.keys);
    const catalog = appCatalog.commandsOf("global").flatMap((command) => command.keys ?? []);
    expect(ours.filter((keys) => !catalog.includes(keys))).toEqual([]);
    expect(catalog.filter((keys) => !ours.includes(keys))).toEqual([]);
  });

  test("each key runs its action", () => {
    const { calls } = setup();
    press("k", { ctrlKey: true });
    press("/");
    press("?", { shiftKey: true });
    press("c");
    for (const letter of ["i", "a", "o", "e", "l", "m", "s", "n"]) {
      press("g");
      press(letter);
    }
    press("i");
    press("S", { shiftKey: true });
    press("[");
    press("M", { shiftKey: true });
    expect(calls).toEqual([
      "search",
      "search",
      "shortcuts",
      "create",
      "go inbox",
      "go agents",
      "go priorities",
      "go delivery",
      "go pipeline",
      "go machines",
      "go settings",
      "machine logins",
      "inbox drawer",
      "sidebar",
      "sidebar",
      "margin",
    ]);
  });

  test("INB-123 / moves the focus to the page's search box, is a slash typed in it, and opens the palette once the box goes", () => {
    const { calls } = setup();
    const page = render(<Box />);
    const box = document.querySelector("input");
    press("/");
    expect(document.activeElement).toBe(box);
    // Typed in the box, it stays a slash.
    expect(pressOn(appKeymap, "/", {}, box ?? undefined)).toBe(false);
    page.unmount();
    press("/");
    expect(calls).toEqual(["search"]);
  });

  test("INB-123 under the navigation drawer / opens the palette, not the box behind it", () => {
    const { calls } = setup();
    render(<Box />);
    let close = () => {};
    settle(() => {
      close = openAppLayer("passthrough").close;
    });
    press("/");
    settle(close);
    expect(calls).toEqual(["search"]);
    expect(document.activeElement).not.toBe(document.querySelector("input"));
  });

  test("INB-123 no command takes $mod+f, so it stays the browser's find", () => {
    const keys = APP_CONTEXTS.flatMap(({ name }) =>
      appCatalog.commandsOf(name).flatMap((command) => command.keys ?? [])
    );
    expect(keys).toContain("$mod+k");
    expect(keys).not.toContain("$mod+f");
  });

  test("an absent action shuts its gate: the key does nothing until it is given", () => {
    const { calls, rerender } = setup({ toggleInboxDrawer: undefined });
    const keys = () => {
      for (const keys of [["g", "d"], ["i"]]) for (const key of keys) press(key);
    };
    keys();
    expect(calls).toEqual([]);
    rerender({
      openDocuments: () => calls.push("documents"),
      toggleInboxDrawer: () => calls.push("drawer"),
    });
    keys();
    expect(calls).toEqual(["documents", "drawer"]);
  });

  // `n` starts chords, so a shut `g n` would hand its second press to one.
  test("G N always opens the machine login page, which says itself when it is not served", () => {
    const { calls } = setup();
    expect(globalBindings().find((binding) => binding.keys.includes("g n"))?.enabled).toBe(true);
    press("g");
    press("n");
    expect(calls).toEqual(["machine logins"]);
  });

  test("G U goes to Issues only while the New Issues flag is on", () => {
    const { calls } = setup();
    const goIssues = () => globalBindings().find((binding) => binding.keys.includes("g u"));
    expect(goIssues()?.enabled).toBe(false);
    settle(() => useFlags.getState().turn("new-issues", true));
    expect(goIssues()?.enabled).toBe(true);
    press("g");
    press("u");
    expect(calls).toEqual(["go issues"]);
  });

  test("the palette offers Sign out only while no sign-out is under way", () => {
    const { calls, rerender } = setup({ signOut: undefined });
    const signOut = () => appKeymap.actions().find((action) => action.label === "Sign out");
    expect(signOut()).toBeUndefined();
    rerender({ signOut: () => calls.push("sign out") });
    signOut()?.run();
    expect(calls).toEqual(["sign out"]);
  });

  test("the palette's Flags opens the flags", () => {
    const { calls } = setup();
    appKeymap
      .actions()
      .find((action) => action.label === "Flags")
      ?.run();
    expect(calls).toEqual(["flags"]);
  });

  test("Shift+M names what it opens", () => {
    const { rerender } = setup();
    const label = () => globalBindings().find((binding) => binding.keys.includes("Shift+M"))?.label;
    expect(label()).toBe("Toggle margin");
    rerender({ toggleMargin: { label: "Open or close Details", run: () => {} } });
    expect(label()).toBe("Open or close Details");
  });
});
