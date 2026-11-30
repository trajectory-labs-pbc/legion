import { SettingsSection } from "@legion/ui/blocks/settings-section";
import { textVariants } from "@legion/ui/lib/typography";
import type { ReactNode } from "react";
import {
  type ApproverGrantResp,
  type PersonSignInResp,
  shortThumbprint,
  useGrants,
  useSignIns,
} from "@/data/settings";
import { type RevocableColumn, RevocableTable } from "@/parts/revocable";
import { Timestamp } from "@/upstream/widgets/timestamp";

const SUBLINE = textVariants({ className: "block", size: "caption", tone: "muted" });

/** How a grant came to be: the policy's, or who decided it. The broker's model judge decides in
 *  the approver's stead, so `decided_by` names it; a broker older than `decided_by` runs no judge. */
function grantedBy(grant: ApproverGrantResp): string {
  if (grant.granted === "automatic") return "Automatically";
  return `Approved by ${grant.decided_by ?? grant.approver}`;
}

/** Why nobody may revoke the grant, or null where somebody may: the broker refuses every person a
 *  grant that names neither an approver nor an operator, and the wire says nobody as `null` or
 *  `""`. Such a grant ends with the machine login that enrolled its session. */
function unrevocable(grant: ApproverGrantResp): string | null {
  const approver = (grant.approver ?? "").trim();
  const operator = (grant.enrollment.operator ?? "").trim();
  return approver === "" && operator === "" ? "Ends with its machine login" : null;
}

/** The grant's enrollment, as its row and its revoke name it. */
const enrollmentOf = ({ enrollment }: ApproverGrantResp) =>
  [enrollment.kind, enrollment.runtime_id, enrollment.operator || "—"].join(" · ");

const GRANT_COLUMNS: readonly RevocableColumn<ApproverGrantResp>[] = [
  {
    header: "Enrollment",
    cell: (grant) => (
      <>
        {enrollmentOf(grant)}
        {grant.enrollment.slot ? (
          <span className={SUBLINE}>slot {grant.enrollment.slot}</span>
        ) : null}
      </>
    ),
  },
  { header: "Names", cell: (grant) => (grant.names ?? []).join(", ") },
  { header: "Granted", cell: grantedBy },
  { header: "Created", cell: (grant) => <Timestamp at={grant.created_at} /> },
  {
    header: "Expires",
    cell: (grant) =>
      grant.expires_at === null ? "When the session ends" : <Timestamp at={grant.expires_at} />,
  },
];

/** The viewer's live credential grants, and every live grant that belongs to no person, which
 *  nobody may revoke one at a time. */
export function GrantsSection(): ReactNode {
  const grants = useGrants();
  return (
    <SettingsSection
      description="Every live grant of your sessions, given automatically or on approval, and the grants you approved. Revoking one ends its access immediately; after you revoke an automatic grant, that session asks before it gets those secrets again. Grants that belong to no person — the ones a service's machine login, or a person's pod the broker no longer maps, took without asking — are listed here to everyone who may see them and cannot be revoked one at a time: revoke that machine login to end every session under it."
      id="credential-grants"
      title="Live grants"
    >
      <RevocableTable
        columns={GRANT_COLUMNS}
        empty="No live grants."
        list={grants}
        noun="grants"
        rowKey={(grant) => grant.grant_id}
        rowName={(grant) =>
          `the grant of ${(grant.names ?? []).join(", ")} to ${enrollmentOf(grant)}`
        }
        title={enrollmentOf}
        unrevocable={unrevocable}
      />
    </SettingsSection>
  );
}

const SIGN_IN_COLUMNS: readonly RevocableColumn<PersonSignInResp>[] = [
  {
    header: "Machine",
    cell: (signIn) => (
      <>
        {signIn.machine}
        <span
          className={textVariants({ className: "block font-mono", size: "caption", tone: "muted" })}
          title={signIn.thumbprint}
        >
          key {shortThumbprint(signIn.thumbprint)}
        </span>
      </>
    ),
  },
  { header: "Signed in", cell: (signIn) => <Timestamp at={signIn.created_at} /> },
  { header: "Last used", cell: (signIn) => <Timestamp at={signIn.last_used_at} /> },
];

/** The viewer's own sign-ins, one per machine they ran `agent-secrets login` on; revoking one
 *  asks first, since every session on that machine loses its access at once. */
export function SignInsSection(): ReactNode {
  const signIns = useSignIns();
  return (
    <SettingsSection
      description="Every machine you have signed in on with `agent-secrets login`. Revoking one ends it now: that machine gets nothing more as you, and the sessions running on it lose their access. Your sign-ins on other machines are untouched."
      id="signins"
      title="Sign-ins"
    >
      <RevocableTable
        columns={SIGN_IN_COLUMNS}
        empty="No sign-ins."
        list={signIns}
        noun="sign-ins"
        question={(signIn) => ({
          title: `Revoke your sign-in on ${signIn.machine}?`,
          description:
            "Every agent session running there loses Dispatch and its secrets at once, and the machine needs you to run `agent-secrets login` again.",
        })}
        rowKey={(signIn) => signIn.signin_id}
        rowName={(signIn) => `your sign-in on ${signIn.machine}`}
        title={(signIn) => signIn.machine}
      />
    </SettingsSection>
  );
}
