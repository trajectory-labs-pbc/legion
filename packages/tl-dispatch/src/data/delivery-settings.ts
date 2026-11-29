import { type UseQueryResult, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiErrorMessage, isLiveQuery } from "@/upstream/api";
import type { DeliverySettings, DeliverySettingsInput } from "@/upstream/contract";
import { deliverySettingsQuery } from "@/upstream/queries";
import {
  SendStoppedError,
  stoppedWriteNote,
  useKeyedWrite,
  useSubmitGuard,
} from "@/upstream/writes";

export type { DeliverySettings, DeliverySettingsInput } from "@/upstream/contract";
export { ownerRepoPattern } from "@/upstream/logic/settings";

/** The delivery timeline's stored settings; `null` where none are stored. */
export function useDeliverySettings(): UseQueryResult<DeliverySettings | null> {
  return useQuery(deliverySettingsQuery());
}

export interface DeliverySettingsSave {
  /** Saves the whole record, unless a save is out already. */
  send: (input: DeliverySettingsInput) => void;
  /** Whether a save is out. */
  pending: boolean;
  /** Why the last save failed, until the next one starts. */
  error: unknown;
}

/** Saves the delivery settings with a `PUT`, one save at a time. A save refreshes the record and
 *  every delivery read that is not live: a live view learns of the save from Dispatch, as a delta,
 *  or as the snapshot a page that had none is answered once a configuration exists. */
export function useSaveDeliverySettings(): DeliverySettingsSave {
  const queryClient = useQueryClient();
  const submitGuard = useSubmitGuard();
  const write = useKeyedWrite({
    inline: true,
    label: () => "Delivery settings saved",
    method: "PUT",
    onSettled: () => submitGuard.release(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: deliverySettingsQuery().queryKey });
      void queryClient.invalidateQueries({
        queryKey: ["delivery"],
        predicate: (query) => !isLiveQuery(query),
      });
    },
    write: (input: DeliverySettingsInput, bounds) => api.putDeliverySettings(input, bounds),
  });
  return {
    send: (input) => submitGuard.guard(() => write.mutate(input)),
    pending: write.isPending,
    error: write.isError ? write.error : undefined,
  };
}

/** What the form says of a failed save: one the reader stopped may have been saved, and its button
 *  then sends what the fields hold; any other failure is the server's message as it wrote it. */
export function saveFailureNote(error: unknown): string {
  return error instanceof SendStoppedError
    ? stoppedWriteNote("the delivery settings", "saved", {
        anew: "Save delivery settings sends what the form holds now.",
      })
    : apiErrorMessage(error, "Couldn't save the delivery settings.");
}
