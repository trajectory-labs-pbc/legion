import { Badge } from "@legion/ui/components/badge";
import { Button } from "@legion/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@legion/ui/components/collapsible";
import { FoldMark } from "@legion/ui/components/fold-mark";
import { Heading } from "@legion/ui/components/heading";
import { TruncatedText } from "@legion/ui/components/truncated-text";
import { textBoxClass, textVariants } from "@legion/ui/lib/typography";
import { memo, type ReactNode, useRef } from "react";
import { type LauncherCredentialResp, machineName, useMachineLogins } from "@/data/machine-logins";
import { type RevocableColumn, RevocableTable, type RevokeQuestion } from "@/parts/revocable";
import { Timestamp } from "@/upstream/widgets/timestamp";

const CUT_CELL = "w-1/4 max-w-0";
// The machine's name takes the width the other columns leave, and is cut only past it.
const NAME_CELL = "w-full max-w-0";

// A pod login (`person` set) and a service's token login have no approver.
function approvedBy(login: LauncherCredentialResp): string {
  if (login.subject == null) return login.approved_by;
  if (login.person != null) return `No one: BROKER_POD_OPERATORS maps ${login.subject} to you`;
  return `No one: ${login.subject}`;
}

// The credential id tells apart two logins of one service on one host.
const loginName = (login: LauncherCredentialResp) =>
  `the machine login for ${machineName(login)}, credential ${login.credential_id}`;

/** What revoking a login ends, and what logs in again after it. */
function revokeOutcome(login: LauncherCredentialResp): string {
  if (login.person != null) {
    return "Every session it started ends at once. The pod logs in again with its token, under a new login, while the broker's BROKER_SERVICE_LOGINS names its Kubernetes account, and that login is yours while BROKER_POD_OPERATORS maps the account to you.";
  }
  if (!login.service) {
    return "Every agent session it started loses its secrets at once, and the machine needs a new login.";
  }
  if (login.subject == null) {
    return "Every session it started, its worker pods included, ends at once.";
  }
  return `Every session it started, its worker pods included, ends at once, and a running pod stays without secrets until it is replaced; ${login.service} logs in again with its Kubernetes token, for the pods it launches next, unless ${login.subject} is removed from the broker's BROKER_SERVICE_LOGINS.`;
}

const question = (login: LauncherCredentialResp): RevokeQuestion => ({
  title: `Revoke ${machineName(login)}?`,
  description: `Credential ${login.credential_id}. ${revokeOutcome(login)}`,
});

/** The table's columns; the credential `newCredential` names is marked New. */
function columns(newCredential: string | undefined): RevocableColumn<LauncherCredentialResp>[] {
  return [
    {
      header: "Machine",
      className: NAME_CELL,
      cell: (login) => (
        <>
          <TruncatedText text={machineName(login)} />
          {login.expired ? (
            <span
              className={textVariants({
                className: "block truncate",
                size: "caption",
                tone: "muted",
              })}
            >
              expired, sessions still running
            </span>
          ) : null}
        </>
      ),
    },
    {
      header: "Credential",
      // One line, as every cell of a row (LR1).
      className: "whitespace-nowrap",
      cell: (login) => (
        <>
          <span className={textVariants({ className: "font-mono", size: "caption" })}>
            {login.credential_id}
          </span>
          {login.credential_id === newCredential ? (
            <Badge className="ml-2" variant="success">
              New
            </Badge>
          ) : null}
        </>
      ),
    },
    {
      header: "Approved by",
      className: CUT_CELL,
      cell: (login) => <TruncatedText text={approvedBy(login)} />,
    },
    {
      header: "Issued",
      cell: (login) => (
        <Timestamp at={login.issued_at} className="whitespace-nowrap tabular-nums" />
      ),
    },
    {
      header: "Expires",
      cell: (login) => (
        <Timestamp at={login.expires_at} className="whitespace-nowrap tabular-nums" />
      ),
    },
  ];
}

/** The machine logins the viewer may revoke that can still reach a secret, on the revocable table
 *  Settings' grants and sign-ins use; `newCredential` is the one this page just approved, marked
 *  New. Once the last Revoke goes, the focus moves to the explanation's toggle above the table.
 *  Memoized, so a keystroke in the page's code field does not draw every row again. */
export const MachineLogins = memo(function MachineLogins({
  newCredential,
}: {
  newCredential?: string;
}): ReactNode {
  const logins = useMachineLogins();
  const howTrigger = useRef<HTMLButtonElement>(null);
  return (
    // A block of the text box, on its measure (IV2); the table's text starts on its edge (GP2).
    <section aria-labelledby="machine-logins-heading" className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <Heading id="machine-logins-heading" size="group">
          Machine logins
        </Heading>
        <Collapsible>
          {/* The fold mark before the label, turned while open (LR7). */}
          <CollapsibleTrigger
            ref={howTrigger}
            render={<Button className="group/fold" size="sm" variant="link" />}
          >
            <FoldMark />
            How machine logins work
          </CollapsibleTrigger>
          <CollapsibleContent className={textBoxClass}>
            <p className={textVariants({ className: "text-pretty", tone: "muted" })}>
              Every machine and every pod logged in as you, and every service's login. A pod logs in
              as you when the broker's BROKER_POD_OPERATORS maps the pod's Kubernetes account to
              you. The list shows a login while it is unexpired or a session it started still runs:
              a session outlives its login's expiry. Only you may revoke the logins of your machines
              and your pods. Anyone signed in may revoke a service's login. Revoking a login ends it
              now: it starts no more sessions, and every session it started loses its secrets.
            </p>
          </CollapsibleContent>
        </Collapsible>
      </div>
      <RevocableTable
        above={howTrigger}
        columns={columns(newCredential)}
        empty="No live machine logins."
        list={logins}
        noun="machine logins"
        question={question}
        rowKey={(login) => login.credential_id}
        rowName={loginName}
        title={machineName}
      />
    </section>
  );
});
