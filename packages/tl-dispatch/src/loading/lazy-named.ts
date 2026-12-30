import { type ComponentType, type LazyExoticComponent, lazy } from "react";
import { importWhenOnline } from "@/upstream/shell";

/** The props of a component; `never` for an export that is not one, which no JSX can then draw. */
export type PropsOf<Export> = Export extends ComponentType<infer Props> ? Props : never;

/**
 * One export of a module whose code is its own chunk. A chunk that fails offline loads again
 * when the network returns; one that fails online rejects.
 */
export function loadNamed<Module, Name extends keyof Module>(
  load: () => Promise<Module>,
  name: Name
): Promise<Module[Name]> {
  return importWhenOnline(load).then((module) => module[name]);
}

/** A lazy component whose load can start before it is drawn. */
type Preloadable<Props> = LazyExoticComponent<ComponentType<Props>> & { preload(): void };

/** A module's component, by its export's name, drawn once its chunk arrives. */
export function lazyNamed<Module, Name extends keyof Module>(
  load: () => Promise<Module>,
  name: Name
): Preloadable<PropsOf<Module[Name]>> {
  let loading: Promise<Module[Name]> | undefined;
  const start = () => {
    loading ??= loadNamed(load, name);
    return loading;
  };
  const Component = lazy(() =>
    start().then((component) => ({
      default: component as ComponentType<PropsOf<Module[Name]>>,
    }))
  );
  return Object.assign(Component, {
    // A failed load fails the draw too, which shows it.
    preload: () => void start().catch(() => undefined),
  });
}
