import { lazyRegion } from "@/loading/lazy-region";

const load = () => import("@/upstream/widgets/push");

// Neither draws, so one whose code fails to load draws no error.
const PushBrowser = lazyRegion("the notifications", load, "PushBrowser", { failed: null });
const CloseFormerPush = lazyRegion("the notifications", load, "CloseFormerPush", { failed: null });

/** Keeps the app's badge at the asks that wait on `login`, and closes the notifications of asks that
 *  no longer do. */
export function PushUpkeep({ login }: { login: string }) {
  return navigator.serviceWorker ? <PushBrowser login={login} /> : null;
}

/** Closes the notifications that Dispatch's former address showed. */
export function FormerPushUpkeep() {
  return navigator.serviceWorker ? <CloseFormerPush /> : null;
}
