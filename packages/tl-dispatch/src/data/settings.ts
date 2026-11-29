import { useQuery } from "@tanstack/react-query";
import { credentialPendingQuery } from "@/upstream/queries";

/** Whether Settings lists the grants and sign-ins: once the broker's pending read answers, unless
 *  it answers `null`, a Dispatch with no secrets broker. A failed read still lists them. */
export function useHasBroker(): boolean {
  const pending = useQuery(credentialPendingQuery());
  return !pending.isPending && pending.data !== null;
}
