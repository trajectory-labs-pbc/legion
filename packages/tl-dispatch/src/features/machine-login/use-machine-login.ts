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

/** A keyed write as `useKeyedWrite` returns it. */
export type KeyedWrite<TData, TVariables = void> = KeyedWriteResult<TData, TVariables, unknown>;

/** What an Approve press sends: the record and the code it was looked up by, and the scopes
 *  ticked when it was pressed, null for a machine login, which sends none. */
export interface ApprovalPress {
  readonly recordId: string;
  readonly code: string;
  readonly scopes: readonly string[] | null;
}

/** A looked-up login as the page shows it: its record, and its decision once one is made. */
interface MachineLoginView {
  record: RecordResponse;
  decided: { credential_id: string | null; event: string } | null;
}

interface MachineLogin {
  /** The code in the field, formatted; a decision on that code empties it for the next machine. */
  code: string;
  typeCode(typed: string): void;
  /** Looks the field's code up, forgetting any decision made on the login shown before. An empty
   *  field sends nothing. */
  lookUp(): void;
  lookup: KeyedWrite<RecordResponse, string>;
  /** How the field's code failed its lookup: the server refused that code, or the lookup failed
   *  for a reason that says nothing of it. Null when the lookup did not fail, or the field holds
   *  another code. */
  codeFailure: "refused" | "failed" | null;
  /** The boxes the person ticked on the shown sign-in; undefined until they tick one, and again
   *  after each lookup, so the page starts the ticks anew. */
  ticked: readonly string[] | undefined;
  tick(scopes: readonly string[]): void;
  /** The approval, whose variables are the press that made it. */
  approve: KeyedWrite<DecisionResponse, ApprovalPress>;
  /** Approves the shown login with `scopes`: a sign-in's ticked scopes, or null for a machine
   *  login. */
  approveWith(scopes: readonly string[] | null): void;
  deny: KeyedWrite<StateResponse>;
  submitGuard: SubmitGuard;
  /** The login the last lookup found, with a decision made here in place of the record's own. */
  view: MachineLoginView | undefined;
}

/** The lookup's refusal that says the typed code is wrong. A blank code is never sent. */
const CODE_REFUSALS = new Set(["NO_SUCH_CODE"]);

/** Whether `record` is a box sign-in's request for approve, which adds the scope to a sign-in the
 *  box holds and mints no credential. */
export const isBoxApprove = (record: RecordResponse): boolean =>
  record.kind === "person_signin_approve";

/** The machine login page's state: the typed code, its lookup, and the two decisions. Each write
 *  carries the code, which lets a login in, so none is `stored`: the code stays in memory. */
export function useMachineLogin(): MachineLogin {
  const [code, setCode] = useState("");
  const [ticked, setTicked] = useState<readonly string[]>();
  const queryClient = useQueryClient();
  const submitGuard = useSubmitGuard();

  const lookup = useKeyedWrite({
    method: "POST",
    inline: true,
    stored: false,
    label: () => "Lookup of a machine login code",
    onSettled: () => submitGuard.release(),
    onSuccess: () => setTicked(undefined),
    write: (lookupCode: string, bounds) => api.lookupMachineCredential(lookupCode, bounds),
  });
  const record = lookup.data ?? undefined;
  const boxApprove = record !== undefined && isBoxApprove(record);
  // The code the shown record was looked up by, not what the field holds now.
  const lookedUpCode = lookup.variables ?? "";
  // A decision empties the field for the next machine, unless another code was typed meanwhile.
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
    stored: false,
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
    stored: false,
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
    lookUp: () => {
      if (code === "") return;
      submitGuard.guard(() => {
        approve.reset();
        deny.reset();
        lookup.mutate(code);
      });
    },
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
