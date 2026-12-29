import type { KeyBinding, KeymapScope } from "@/upstream/keys";

import type { EngineStack } from "./engine-stack";
import {
  type Catalog,
  type CommandSpec,
  type CommandSpecs,
  canRun,
  type OverlayReach,
} from "./schema";

export const UNDER_OVERLAY = ":under-overlay";

const TYPED_KEYS = ":typed-keys";

const typesCharacter = (keys: string) => /^(Shift\+)?.$/.test(keys);

export function commandIdOf(bindingId: string): string {
  return bindingId.replace(UNDER_OVERLAY, "").replace(TYPED_KEYS, "");
}

function bindingsOf(spec: CommandSpec, gate: () => boolean = () => true): KeyBinding[] {
  const { command } = spec;
  const keys = command.keys ?? [];
  const binding = (id: string, own: readonly string[], inEditable: boolean): KeyBinding => ({
    id,
    keys: own,
    label: spec.label,
    effect: spec.effect,
    // The engine runs a binding only once its `when` holds, which is `canRun`.
    run: () => spec.run(),
    when: () => canRun(spec) && gate(),
    ...(inEditable ? { inEditable: true } : {}),
    // Stated every time: the engine's own default drops a binding with two keys.
    palette: command.hideFrom?.includes("palette") !== true,
  });
  const typed = keys.filter(typesCharacter);
  if (command.inEditable !== true || typed.length === 0) {
    return [binding(command.id, keys, command.inEditable === true)];
  }
  return [
    binding(
      command.id,
      keys.filter((key) => !typesCharacter(key)),
      true
    ),
    { ...binding(`${command.id}${TYPED_KEYS}`, typed, false), palette: false },
  ];
}

interface ContextBindings {
  scope: KeymapScope;
  own: KeyBinding[];
  underOverlays: { reach: OverlayReach; binding: KeyBinding }[];
}

export function contextBindings(
  catalog: Catalog,
  context: string,
  specs: CommandSpecs,
  stack: EngineStack
): ContextBindings {
  const { scope } = catalog.context(context);
  // Not `flatMap(bindingsOf)`: the index would become the gate.
  const own = specs.flatMap((spec) => bindingsOf(spec));
  const underOverlays =
    scope === "global"
      ? specs
          .filter((spec) => (spec.command.keys ?? []).length > 0)
          .flatMap((spec) => {
            const reach = spec.command.overlays ?? "under-most";
            return bindingsOf(spec, () => stack.now().passes(reach)).map((binding) => ({
              reach,
              binding: { ...binding, id: `${binding.id}${UNDER_OVERLAY}`, palette: false },
            }));
          })
      : [];
  return { scope, own, underOverlays };
}
