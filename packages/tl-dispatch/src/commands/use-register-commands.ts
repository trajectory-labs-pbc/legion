import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import {
  appKeymap,
  DIALOG_SCOPE,
  type KeyBinding,
  type KeymapScope,
  useKeymapScope,
} from "@/upstream/keys";

import { contextBindings } from "./bindings";
import { type CommandStore, commandStore } from "./command-store";
import { appStack, passing } from "./engine-stack";
import type { Catalog, CommandSpecs } from "./schema";

/**
 * Registers bindings with the app's key engine while mounted. The engine copies a binding's
 * label when it registers, so a new label registers the bindings again; runs and gates are read
 * live, as upstream's `useKeymap` reads them.
 */
function useEngineBindings(scope: KeymapScope, bindings: readonly KeyBinding[]): void {
  const latest = useRef(bindings);
  // Before the registration below, which reads it when the signature moves.
  useLayoutEffect(() => {
    latest.current = bindings;
  });
  const signature = bindings
    .map((binding) => `${binding.id}=${[binding.keys].flat().join(",")}=${binding.label}`)
    .join("\n");
  // `signature` stands in for the bindings, read through `latest`
  useLayoutEffect(() => {
    const proxies = latest.current.map((binding, index) => ({
      ...binding,
      run: (event: KeyboardEvent) => latest.current[index]?.run(event),
      when: () => latest.current[index]?.when?.() !== false,
    }));
    return appKeymap.register(scope, proxies);
  }, [scope, signature]);
}

/** Holds the specs in the store while mounted, with the last commit's state. */
function useStoredSpecs(store: CommandStore, specs: CommandSpecs): void {
  const latest = useRef(specs);
  useLayoutEffect(() => {
    latest.current = specs;
  });
  const ids = specs.map((spec) => spec.command.id).join("\n");
  // `ids` stands in for the specs, read through `latest`
  useLayoutEffect(() => {
    const releases = latest.current.map((spec) => store.register(spec));
    return () => {
      for (const release of releases) release();
    };
  }, [store, ids]);
  useLayoutEffect(() => {
    for (const spec of specs) store.update(spec);
  });
}

/**
 * Registers a context's specs with the app's key engine and its command store while mounted, so
 * keys, buttons and the sheet read one spec. A page's context also makes its page's scope live,
 * as upstream's page does while it is drawn. A dialog's context pushes no scope: the dialog scope
 * is on the stack while an overlay of ours is open (`trackEngineStack`), so its keys run then.
 */
export function useRegisterCommands(catalog: Catalog, context: string, specs: CommandSpecs): void {
  const { scope, own, underOverlays } = contextBindings(catalog, context, specs, appStack);
  const passes = useSyncExternalStore(appStack.subscribe, () => passing(appStack));
  // A page's scope is on the engine's stack while its commands are mounted; the global one always is.
  useKeymapScope(scope === "global" || scope === DIALOG_SCOPE ? null : scope);
  useEngineBindings(scope, own);
  // Registered only while it can fire, so its chords never swallow a key under another dialog.
  useEngineBindings(
    DIALOG_SCOPE,
    underOverlays.filter(({ reach }) => passes.split(" ").includes(reach)).map((u) => u.binding)
  );
  useStoredSpecs(commandStore, specs);
}
