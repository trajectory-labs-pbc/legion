import { Heading, HeadingSection } from "@legion/ui/components/heading";
import { textVariants } from "@legion/ui/lib/typography";
import type { ReactNode } from "react";

import type { RecordResponse } from "@/upstream/contract";
import { Timestamp } from "@/upstream/widgets/timestamp";
import { isBoxApprove } from "./use-machine-login";

const LIFETIME_UNITS: ReadonlyArray<{ seconds: number; unit: string }> = [
  { seconds: 86400, unit: "day" },
  { seconds: 3600, unit: "hour" },
  { seconds: 60, unit: "minute" },
];

function formatLifetime(seconds: number | null): string {
  if (seconds === null) return "until the session ends";
  for (const { seconds: unitSeconds, unit } of LIFETIME_UNITS) {
    if (seconds >= unitSeconds) {
      const count = Math.round(seconds / unitSeconds);
      return `${count} ${unit}${count === 1 ? "" : "s"}`;
    }
  }
  return `${seconds} second${seconds === 1 ? "" : "s"}`;
}

// The approver a record names when any signed-in person may decide it.
const ANYONE_APPROVER = "anyone";

/** A looked-up machine login, Dispatch sign-in (`signIn`) or box-approve request: what it asks,
 *  its durations, its approver and its reason. A box-approve request mints no credential, so it
 *  has no lifetime or policy: it names its machine and its box key, shortened as the box shows it
 *  (`boxKey`), for its person to compare. */
export function RecordFacts({
  boxKey,
  record,
  signIn,
}: {
  boxKey: string | null;
  record: RecordResponse;
  signIn: boolean;
}): ReactNode {
  const pending = record.state === "pending";
  const boxApprove = isBoxApprove(record);
  return (
    <div className="space-y-3">
      <Heading size="section">
        <span className="wrap-anywhere">
          {boxApprove ? record.machine_account : (record.identifiers ?? []).join(", ")}
        </span>{" "}
        {pending ? "asks" : "asked"} to{" "}
        {boxApprove
          ? "approve as you"
          : signIn
            ? "sign in to Dispatch"
            : `start ${record.service ? `worker pods as ${record.service}` : "agent sessions as you"}`}
      </Heading>
      <div className={textVariants()}>
        {boxApprove ? (
          record.thumbprint === null || boxKey === null ? null : (
            <p className="flex h-8 items-center gap-1">
              Box sign-in{" "}
              <span className="font-mono" title={record.thumbprint}>
                key {boxKey}
              </span>
            </p>
          )
        ) : (
          <p className="flex h-8 items-center">
            {signIn ? "Sign-in" : "Login"} lasts {formatLifetime(record.lifetime_seconds)}
          </p>
        )}
        {pending || record.state === "expired" ? (
          <p className="flex h-8 items-center gap-1">
            Request {pending ? "expires" : "expired"}
            <Timestamp at={record.expires_at} className="tabular-nums" />
          </p>
        ) : null}
        <p className="flex h-8 items-center">
          Approver:{" "}
          {record.approver === ANYONE_APPROVER ? "Anyone signed in to Dispatch" : record.approver}
        </p>
        <p className={textVariants({ size: "caption", tone: "muted" })}>
          Requested <Timestamp at={record.requested_at} className="tabular-nums" />
          {boxApprove ? null : (
            <>
              {" "}
              · Policy <span className="font-mono">{record.rules_version}</span>
            </>
          )}
        </p>
      </div>
      {record.reason === "" ? null : (
        <div>
          <HeadingSection>
            <Heading size="group" tone="muted">
              The agent's stated reason
            </Heading>
            <blockquote
              className={textVariants({
                className: "mt-1 border-l-2 border-border pl-3 whitespace-pre-wrap",
              })}
            >
              {record.reason}
            </blockquote>
          </HeadingSection>
        </div>
      )}
      {pending && record.service ? (
        <p className={textVariants({ tone: "muted" })}>
          It is a service's login from before services logged in with their own Kubernetes token,
          and no one can approve it any more: deny it, or let it expire.
        </p>
      ) : null}
    </div>
  );
}
