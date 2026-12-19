// Loaded before every test file, after upstream's preloads (bunfig.toml).
import { afterEach, beforeEach } from "bun:test";
import { notifyManager } from "@tanstack/react-query";
import { loadHotkeyTooltip } from "@/commands/hotkey-tooltip";
import { useFlags } from "@/stores/flags";
import { useUiPreferences } from "@/stores/ui-preferences";
import { resetWidth } from "./viewport";

// The app loads the key tooltips' code after its first paint. Here it is in place before any
// test, so its arrival is never an update outside `act` in whichever file mounts a tooltip first.
await loadHotkeyTooltip();

// The live views' snapshot is a window global every store writes; each test starts without one.
afterEach(() => {
  window.__dispatchLiveViews = undefined;
});

// Before, not after: a file's own afterEach that throws would skip a later reset.
beforeEach(resetWidth);

// The app's start sets its own query scheduler, which outlives the file that loaded it and
// tells updates outside `act`: each test starts on the synchronous one upstream's setup sets.
beforeEach(() => notifyManager.setScheduler((callback) => callback()));

// Each test starts with empty storage, and a store from its first state: it keeps its state in
// memory between tests. The reset writes the store's key, so the clear comes after it.
beforeEach(() => {
  useUiPreferences.setState(useUiPreferences.getInitialState(), true);
  useFlags.setState(useFlags.getInitialState(), true);
  window.localStorage.clear();
});
