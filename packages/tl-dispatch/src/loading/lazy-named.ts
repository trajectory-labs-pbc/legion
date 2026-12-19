import { type ComponentType, type LazyExoticComponent, lazy } from "react";
import { importWhenOnline } from "@/upstream/shell";

export type PropsOf<Export> = Export extends ComponentType<infer Props> ? Props : never;

/**
 * A chunk that fails offline loads again when the network returns; one that fails online rejects.
 */
export function loadNamed<Module, Name extends keyof Module>(
  load: () => Promise<Module>,
  name: Name
): Promise<Module[Name]> {
  return importWhenOnline(load).then((module) => module[name]);
}

export function lazyNamed<Module, Name extends keyof Module>(
  load: () => Promise<Module>,
  name: Name
): LazyExoticComponent<ComponentType<PropsOf<Module[Name]>>> {
  return lazy(() =>
    loadNamed(load, name).then((component) => ({
      default: component as ComponentType<PropsOf<Module[Name]>>,
    }))
  );
}
