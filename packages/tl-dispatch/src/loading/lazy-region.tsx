import { type ComponentType, lazy, type ReactNode, Suspense, useState } from "react";
import { ForkView } from "@/upstream/mark";
import { ErrorBoundary } from "@/upstream/shell";

import { loadNamed, type PropsOf } from "./lazy-named";

/**
 * A module's component whose code is its own chunk, drawn as `fallback` (else nothing) until it
 * arrives. A chunk that fails offline loads again when the network returns. One that fails online
 * draws `failed` in its place, else the region's error; either way the rest of the app stays.
 */
export function lazyRegion<Module, Name extends keyof Module>(
  region: string,
  load: () => Promise<Module>,
  name: Name,
  { fallback = null, failed }: { fallback?: ReactNode; failed?: ReactNode } = {}
): ComponentType<PropsOf<Module[Name]> & object> {
  // The lazy component takes the props its own component takes, which is what this one is given.
  const View = lazy<ComponentType<object>>(() =>
    loadNamed(load, name).then(
      (component) => ({ default: component as unknown as ComponentType<object> }),
      (error: unknown) => {
        if (failed === undefined) throw error;
        console.error(`Dispatch: ${region} failed to load`, error);
        return { default: () => failed };
      }
    )
  );
  return function LazyRegion(props) {
    return (
      <ErrorBoundary region={region}>
        <ForkView>
          <Suspense fallback={fallback}>
            <View {...props} />
          </Suspense>
        </ForkView>
      </ErrorBoundary>
    );
  };
}

/** A lazy region that loads the first time it opens and stays drawn for its close. */
export function lazyOverlay<Module, Name extends keyof Module>(
  region: string,
  load: () => Promise<Module>,
  name: Name
): ComponentType<PropsOf<Module[Name]> & { open: boolean }> {
  const View = lazyRegion(region, load, name);
  return function LazyOverlay(props) {
    const [opened, setOpened] = useState(false);
    if (props.open && !opened) setOpened(true);
    return opened ? <View {...props} /> : null;
  };
}
