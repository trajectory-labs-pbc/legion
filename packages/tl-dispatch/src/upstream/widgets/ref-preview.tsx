import { RefPreviewHost as UpstreamRefPreviewHost } from "@upstream-dispatch/features/refs/RefPreview";
import { parseNodeReference } from "@upstream-dispatch/features/refs/routes";
import {
  type ReferenceTargetKind,
  referenceTargetKind,
} from "@upstream-dispatch/features/refs/target-id";
import { useEffect } from "react";

import { upstreamView } from "@/upstream/mark";

/** The kinds upstream's hover card has content for. An agent, a role, a person and a component
 *  are none of them: their card would open empty, a bordered box under the reference. */
const PREVIEWED: ReadonlySet<ReferenceTargetKind> = new Set([
  "ask",
  "block",
  "comment",
  "document",
  "issue",
  "message",
]);

/** Takes the card's trigger off a drawn reference it would open empty for, before upstream's
 *  listeners, which read it after this capture phase, see the pointer or the focus reach it. The
 *  link itself stays. */
function disarmEmptyPreview(event: Event): void {
  const trigger =
    event.target instanceof Element ? event.target.closest("[data-dispatch-ref]") : null;
  const reference = trigger?.getAttribute("data-dispatch-ref");
  if (trigger === null || trigger === undefined || reference === null || reference === undefined)
    return;
  const route = parseNodeReference(reference);
  if (route === undefined || !PREVIEWED.has(referenceTargetKind(route))) {
    trigger.removeAttribute("data-dispatch-ref");
  }
}

/** Keeps upstream's hover card from opening empty: a hook, so the view it guards stays marked. */
export function useNoEmptyRefPreviews(): void {
  useEffect(() => {
    document.addEventListener("pointerover", disarmEmptyPreview, true);
    document.addEventListener("focusin", disarmEmptyPreview, true);
    return () => {
      document.removeEventListener("pointerover", disarmEmptyPreview, true);
      document.removeEventListener("focusin", disarmEmptyPreview, true);
    };
  }, []);
}

export const RefPreviewHost = upstreamView(UpstreamRefPreviewHost);
