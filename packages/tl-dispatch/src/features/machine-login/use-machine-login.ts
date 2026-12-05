import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, apiErrorCodeIn } from "@/upstream/api";
import type { DecisionResponse, RecordResponse, StateResponse } from "@/upstream/contract";
import { credentialPendingQuery, machineLoginsQuery, signInsQuery } from "@/upstream/queries";
import {
  type KeyedWriteResult,
  type SubmitGuard,
  useKeyedWrite,
  useSubmitGuard,
} from "@/upstream/writes";
import { formatMachineCode } from "./format-machine-code";

export type KeyedWrite<TData, TVariables = void> = KeyedWriteResult<TData, TVariables, unknown>;

export interface ApprovalPress {
  readonly recordId: string;
  readonly code: string;
  readonly scopes: readonly string[] | null;
}

interface MachineLoginView {
  record: RecordResponse;
  decided: { credential_id: string | null; event: string } | null;
}

interface MachineLogin {
  code: string;
  typeCode(typed: string): void;
  lookUp(): void;
  lookup: KeyedWrite<RecordResponse, string>;
  codeFailure: "refused" | "failed" | null;
  ticked: readonly string[] | undefined;
  tick(scopes: readonly string[]): void;
  approve: KeyedWrite<DecisionResponse, ApprovalPress>;
  approveWith(scopes: readonly string[] | null): void;
  deny: KeyedWrite<StateResponse>;
  submitGuard: SubmitGuard;
  view: MachineLoginView | undefined;
}

/** The lookup's refusal that says the typed code is wrong. A blank code is never sent. */
const CODE_REFUSALS = new Set(["NO_SUCH_CODE"]);

/** Whether `record` is a box sign-in's request for approve, which adds the scope to a sign-in the
 *  box holds and mints no credential. */
export const isBoxApprove = (record: RecordResponse): boolean =>
  record.kind === "person_signin_approve";

export function useMachineLogin(): MachineLogin {
  const [code, setCode] = useState("");
  const [ticked, setTicked] = useState<readonly string[]>();
  const queryClient = useQueryClient();
  const submitGuard = useSubmitGuard();

  const lookup = useKeyedWrite({
    method: "POST",
    inline: true,
    label: () => "Lookup of a machine login code",
    onSettled: () => submitGuard.release(),
    onSuccess: () => setTicked(undefined),
    write: (lookupCode: string, bounds) => api.lookupMachineCredential(lookupCode, bounds),
  });
  const record = lookup.data ?? undefined;
  const boxApprove = record !== undefined && isBoxApprove(record);
  // The code the shown record was looked up by, not what the field holds now.
  const lookedUpCode = lookup.variables ?? "";
  const clearDecided = (decidedCode: string) =>
    setCode((typed) => (typed === decidedCode ? "" : typed));
  // A decision someone else made first is looked up again; the field empties once that shows.
  const settle = (decided: unknown, decidedCode: string) => {
    if (decided !== null) clearDecided(decidedCode);
    else lookup.mutate(decidedCode, { onSuccess: () => clearDecided(decidedCode) });
  };

  // The request and the view of its answer are the press's own, whatever the page shows after.
  const approve = useKeyedWrite<DecisionResponse, ApprovalPress>({
    method: "POST",
    write: (press, bounds) =>
      api.approveCredentialRecord(
        press.recordId,
        { code: press.code, ...(press.scopes === null ? {} : { scopes: [...press.scopes] }) },
        bounds
      ),
    inline: true,
    label: () => "Approval of a machine login",
    onSettled: () => submitGuard.release(),
    onSuccess: (decided, press) => {
      if (boxApprove) {
        void queryClient.invalidateQueries({ queryKey: signInsQuery().queryKey });
      } else {
        void queryClient.invalidateQueries({ queryKey: credentialPendingQuery().queryKey });
        void queryClient.invalidateQueries({ queryKey: machineLoginsQuery().queryKey });
      }
      settle(decided, press.code);
    },
  });
  const deny = useKeyedWrite<StateResponse>({
    method: "POST",
    write: (_variables, bounds) =>
      api.denyCredentialRecord(record?.record_id ?? "", { code: lookedUpCode }, bounds),
    inline: true,
    label: () => "Denial of a machine login",
    onSettled: () => submitGuard.release(),
    onSuccess: (decided) => {
      if (!boxApprove) {
        void queryClient.invalidateQueries({ queryKey: credentialPendingQuery().queryKey });
      }
      settle(decided, lookedUpCode);
    },
  });

  return {
    code,
    typeCode: (typed) => setCode(formatMachineCode(typed)),
    lookUp: () =>
      submitGuard.guard(() => {
        approve.reset();
        deny.reset();
        lookup.mutate(code);
      }),
    lookup,
    codeFailure:
      lookup.isError && lookedUpCode === code
        ? apiErrorCodeIn(lookup.error, CODE_REFUSALS)
          ? "refused"
          : "failed"
        : null,
    ticked,
    tick: setTicked,
    approve,
    approveWith: (scopes) =>
      approve.mutate({ code: lookedUpCode, recordId: record?.record_id ?? "", scopes }),
    deny,
    submitGuard,
    view:
      record === undefined
        ? undefined
        : viewOf(record, approve.data ?? undefined, deny.data ?? undefined),
  };
}

/** An approval names the credential it minted; a denial names none. */
function viewOf(
  record: RecordResponse,
  approved: DecisionResponse | undefined,
  denied: StateResponse | undefined
): MachineLoginView {
  const made = approved ?? denied;
  return made === undefined
    ? { decided: record.decided, record }
    : {
        decided: { credential_id: approved?.credential_id ?? null, event: made.state },
        record: { ...record, state: made.state },
      };
}
