import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { mergeConfig, type PluginOption, type UserConfig } from "vite";
import upstream from "../dispatch/web/vite.config";
import { writeEntryModules } from "./scripts/entry-modules";
import { oneCopyEach } from "./scripts/one-copy-each";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// The libraries both apps' code reaches come from the root install (packages/ui/scripts/link-root-packages.ts).
// packages/ui's components import the UI packages, which this app installs too: the build takes
// this app's copy of each.
const { rootPackages, uiPackages } = JSON.parse(readFileSync(at("package.json"), "utf8")) as {
  rootPackages: string[];
  uiPackages: string[];
};

// Upstream's loader of its browser timings SDK, which this app never loads: Rollup refuses to emit the
// SDK's chunk when no page reaches the loader.
const TIMINGS_LOADER = "dispatch-native-import:dispatch-rum-sdk";

const isTimingsLoader = (plugin: PluginOption) =>
  typeof plugin === "object" &&
  plugin !== null &&
  "name" in plugin &&
  plugin.name === TIMINGS_LOADER;

const upstreamPlugins = upstream.plugins ?? [];
if (!upstreamPlugins.some(isTimingsLoader)) {
  throw new Error(`upstream's Vite config has no ${TIMINGS_LOADER} plugin to leave out`);
}

// Upstream's build (its plugins, notices, define, editor aliases, proxy), with this app's entry,
// its own aliases and one copy of each shared library. An alias list comes before upstream's.
const upstreamBuild = {
  ...upstream,
  plugins: upstreamPlugins.filter((plugin) => !isTimingsLoader(plugin)),
};

export default mergeConfig(upstreamBuild, {
  root: at("."),
  publicDir: at("../dispatch/web/public"),
  plugins: [
    oneCopyEach({ root: rootPackages, ui: uiPackages }, `${at("node_modules")}/`),
    // Outside dist, which the image copies whole; the migration compares it across builds.
    writeEntryModules(at("../.."), at(".build/entry-modules.json")),
  ],
  resolve: {
    dedupe: [...rootPackages, ...uiPackages],
    alias: [
      { find: "@", replacement: at("./src") },
      { find: "@upstream-dispatch", replacement: at("../dispatch/web/src") },
      // Vite resolves a folder to its index.ts, as the UI package's exports do.
      { find: /^@legion\/ui\/(ui|components|blocks|lib)\//, replacement: `${at("../ui/src")}/$1/` },
    ],
  },
} satisfies UserConfig);
