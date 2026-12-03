import { describe, expect, it } from "bun:test";
import { renderHook } from "@testing-library/react";

import { ModalSurfaceProvider, useIsInsideModalSurface } from "./modal-surface-context";

describe("the modal surface", () => {
  it("is known inside its provider only", () => {
    expect(renderHook(useIsInsideModalSurface).result.current).toBe(false);
    expect(
      renderHook(useIsInsideModalSurface, { wrapper: ModalSurfaceProvider }).result.current
    ).toBe(true);
  });
});
