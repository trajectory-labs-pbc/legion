import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  createAlertDialogHandle,
} from "@legion/ui/components/alert-dialog";
import { Badge } from "@legion/ui/components/badge";
import { Button } from "@legion/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@legion/ui/components/collapsible";
import { Heading } from "@legion/ui/components/heading";
import { Skeleton } from "@legion/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@legion/ui/components/table";
import { TruncatedText } from "@legion/ui/components/truncated-text";
import { textVariants } from "@legion/ui/lib/typography";
import { useQuery } from "@tanstack/react-query";
import { ChevronDownIcon, ChevronRightIcon } from "lucide-react";
import { Fragment, memo, type ReactNode, useRef, useState } from "react";
import { ReadFailure, refreshFailureOf, useReadFailure } from "@/data/read-failure";
import { WriteFailure } from "@/data/write-failure";
import { useSkeleton } from "@/loading/page-skeleton";
import type { LauncherCredentialResp } from "@/upstream/contract";
import { machineName, signInScopes, signInScopesText } from "@/upstream/logic/machine-login";
import { machineLoginsQuery } from "@/upstream/queries";
import { type FocusFallback, firstUsable, useFocusKeeper } from "@/upstream/shell";
import { Timestamp } from "@/upstream/widgets/timestamp";
import { refusedNote } from "@/upstream/writes";
import { isListed, type Revoke, useRevoke } from "./use-revoke";

type RevokeQuestion = ReturnType<typeof createAlertDialogHandle<LauncherCredentialResp>>;

const HEADINGS = ["Machine", "Credential", "Approved by", "Issued", "Expires"] as const;
const MUTED = textVariants({ tone: "muted" });
const CUT_CELL = "w-1/4 max-w-0";

// A pod login (`person` set) and a service's token login have no approver.
function approvedBy(login: LauncherCredentialResp): string {
  if (login.subject == null) return login.approved_by;
  if (login.person != null) return `No one: BROKER_POD_OPERATORS maps ${login.subject} to you`;
  return `No one: ${login.subject}`;
}

/** What a login is called in its Revoke's name and question, and in a refused revoke's line. */
const loginKind = (login: LauncherCredentialResp) =>
  signInScopes(login) === null ? "machine login" : "Dispatch sign-in";

// The credential id tells apart two logins of one service on one host.
const loginName = (login: LauncherCredentialResp) =>
  `the ${loginKind(login)} for ${machineName(login)}, credential ${login.credential_id}`;

/** What revoking a login ends, and what logs in again after it. */
function revokeOutcome(login: LauncherCredentialResp): string {
  if (signInScopes(login) !== null) {
    return "It ends at once, and the session or tool needs a new approval.";
  }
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

/** A row's Revoke, which asks first. While a revoke is out every Revoke is held, never disabled:
 *  it keeps its Tab stop, and a press asks nothing. */
function RevokeButton({
  login,
  question,
  revoke,
  row,
}: {
  login: LauncherCredentialResp;
  question: RevokeQuestion;
  revoke: Revoke;
  /** The row's place in the list, which the focus reads once the row goes. */
  row: number;
}): ReactNode {
  const held = revoke.pending !== undefined;
  const pending = revoke.pending?.credential_id === login.credential_id;
  return (
    <AlertDialogTrigger
      handle={question}
      onClick={(event) => {
        if (held) event.preventBaseUIHandler();
      }}
      payload={login}
      render={
        <Button
          aria-disabled={held || undefined}
          aria-label={`Revoke ${loginName(login)}`}
          data-disabled={held || undefined}
          data-row-revoke={row}
          loading={pending}
          size="sm"
          variant="outline"
        />
      }
    >
      Revoke
    </AlertDialogTrigger>
  );
}

/** The one question every row's Revoke asks, about the login that row passed it. */
function RevokeQuestionDialog({
  finalFocus,
  question,
  revoke,
}: {
  finalFocus: (login: LauncherCredentialResp) => HTMLElement | true | undefined;
  question: RevokeQuestion;
  revoke: Revoke;
}): ReactNode {
  return (
    <AlertDialog handle={question}>
      {({ payload: login }) =>
        login === undefined ? null : (
          <AlertDialogContent finalFocus={() => finalFocus(login)}>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Revoke the {loginKind(login)} for {machineName(login)}?
              </AlertDialogTitle>
              <AlertDialogDescription>
                {revokeOutcome(login)} This revokes credential{" "}
                <span className="inline-block max-w-full wrap-anywhere">
                  <span className="font-mono">{login.credential_id}</span>.
                </span>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => revoke.send(login)} variant="destructive">
                Revoke
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )
      }
    </AlertDialog>
  );
}

/** A line of the Machine cell. While its text is cut it is at least 26 px tall with the text on its
 *  middle (below 1280 px, upstream's 44 px floor sets the button's height), so each 24 px band
 *  keeps 1 px clear above and below (PT2). Where two bands touch, Chromium's hit test gives the
 *  upper band's lowest 0.5 to 0.75 px to the lower band; 26 px is the smallest height that leaves
 *  1 px on each side. The selector matches the button TruncatedText draws while its text is cut. */
const CUT_LINE = "flex items-center has-[>button[data-slot=truncated-text]]:min-h-6.5";
const SUB_LINE = textVariants({ className: CUT_LINE, size: "caption", tone: "muted" });

/** A Dispatch sign-in's lines under its machine: its approved scopes, then the reason its request
 *  gave, which tells two sign-ins of one host apart. A machine login draws none. */
function SignInLines({ login }: { login: LauncherCredentialResp }): ReactNode {
  const approved = signInScopes(login);
  if (approved === null) return null;
  return (
    <>
      <span className={SUB_LINE}>
        <TruncatedText text={`Dispatch sign-in: ${signInScopesText(approved)}`} />
      </span>
      {login.reason === "" ? null : (
        <span className={SUB_LINE}>
          <TruncatedText text={login.reason} />
        </span>
      )}
    </>
  );
}

const LOADING_ROWS = [0, 1, 2];

/** The list's rows while they load: a loaded row's cells, a still bar under each heading and a
 *  Revoke no one sees or reaches, so they are as tall as a one-line loaded row at any width, and
 *  the headings stay near where the loaded rows put them. */
function LoadingRows(): ReactNode {
  return LOADING_ROWS.map((row) => (
    <TableRow key={row}>
      <TableCell className={CUT_CELL}>
        <Skeleton className="h-4 w-full" />
      </TableCell>
      <TableCell>
        <Skeleton className="h-4 w-20" />
      </TableCell>
      <TableCell className={CUT_CELL}>
        <Skeleton className="h-4 w-full" />
      </TableCell>
      <TableCell>
        <Skeleton className="h-4 w-24" />
      </TableCell>
      <TableCell>
        <Skeleton className="h-4 w-24" />
      </TableCell>
      <TableCell className="text-right">
        <Button aria-hidden className="invisible" size="sm" tabIndex={-1} variant="outline">
          Revoke
        </Button>
      </TableCell>
    </TableRow>
  ));
}

function LoginRows({
  logins,
  newCredential,
  question,
  revoke,
}: {
  logins: readonly LauncherCredentialResp[];
  newCredential: string | undefined;
  question: RevokeQuestion;
  revoke: Revoke;
}): ReactNode {
  const span = HEADINGS.length + 1;
  if (logins.length === 0) {
    return (
      <TableRow>
        <TableCell className={MUTED} colSpan={span}>
          No live machine logins.
        </TableCell>
      </TableRow>
    );
  }
  const { refused } = revoke;
  return logins.map((login, row) => (
    <Fragment key={login.credential_id}>
      <TableRow>
        <TableCell className={textVariants({ className: CUT_CELL, weight: "medium" })}>
          <span className={CUT_LINE}>
            <TruncatedText text={machineName(login)} />
          </span>
          <SignInLines login={login} />
          {login.expired ? (
            <span className={SUB_LINE}>
              <TruncatedText text="expired, sessions still running" />
            </span>
          ) : null}
        </TableCell>
        <TableCell className={MUTED}>
          <span className={textVariants({ className: "font-mono", size: "caption" })}>
            {login.credential_id}
          </span>
          {login.credential_id === newCredential ? (
            <Badge className="ml-2" variant="success">
              New
            </Badge>
          ) : null}
        </TableCell>
        <TableCell className={textVariants({ className: CUT_CELL, tone: "muted" })}>
          <TruncatedText text={approvedBy(login)} />
        </TableCell>
        <TableCell className={MUTED}>
          <Timestamp at={login.issued_at} className="whitespace-nowrap tabular-nums" />
        </TableCell>
        <TableCell className={MUTED}>
          <Timestamp at={login.expires_at} className="whitespace-nowrap tabular-nums" />
        </TableCell>
        <TableCell className="text-right">
          <RevokeButton login={login} question={question} revoke={revoke} row={row} />
        </TableCell>
      </TableRow>
      {refused?.credential_id === login.credential_id ? (
        <TableRow>
          <TableCell className="whitespace-normal" colSpan={span}>
            <WriteFailure
              anew="Pressing Revoke again sends a new revoke."
              error={revoke.error}
              refused={(error) => refusedNote(`revoke ${loginName(refused)}`, error)}
              what={`the revoke of ${loginName(refused)}`}
            />
          </TableCell>
        </TableRow>
      ) : null}
    </Fragment>
  ));
}

const rowOf = (revoke: HTMLElement | null | undefined) => Number(revoke?.dataset.rowRevoke ?? 0);

/** Where the focus goes once a revoked row takes its Revoke away: the Revoke now drawn in row `at`
 *  (the next row's), else the nearest one before it, else `above`. */
function afterRevoke(root: HTMLElement | null, above: HTMLElement | null, at = 0) {
  const revokes = [...(root?.querySelectorAll<HTMLElement>("[data-row-revoke]") ?? [])];
  const before = revokes.filter((revoke) => rowOf(revoke) < at).reverse();
  return firstUsable(...revokes.filter((revoke) => rowOf(revoke) >= at), ...before, above);
}

/** The machine logins the viewer may revoke that can still reach a secret; `newCredential` is the
 *  one this page just approved, marked New. Memoized, so a keystroke in the page's code field
 *  does not draw every row again. */
export const MachineLogins = memo(function MachineLogins({
  newCredential,
}: {
  newCredential?: string;
}): ReactNode {
  const logins = useQuery({ ...machineLoginsQuery(), select: (data) => data.credentials ?? [] });
  // The refusal follows the rows shown, which come from the same query.
  const revoke = useRevoke(logins.data);
  const [question] = useState(createAlertDialogHandle<LauncherCredentialResp>);
  const [howOpen, setHowOpen] = useState(false);
  const section = useRef<HTMLElement>(null);
  const howTrigger = useRef<HTMLButtonElement>(null);
  const fallbacks: readonly FocusFallback[] = [
    // The gone row keeps its Revoke, which names the row it stood in.
    ({ lost, root }) => {
      const gone = lost.closest("tr")?.querySelector<HTMLElement>("[data-row-revoke]");
      return afterRevoke(root, howTrigger.current, rowOf(gone));
    },
  ];
  useFocusKeeper(section, fallbacks);
  // Back to its row's Revoke, else, once a revoke took the row, the first listed Revoke: the
  // question knows its login, not the row the login stood in.
  const finalFocus = (login: LauncherCredentialResp) =>
    isListed(logins.data, login) || afterRevoke(section.current, howTrigger.current);
  const fault = useReadFailure(logins);
  const refreshFault = refreshFailureOf(logins);
  const skeleton = useSkeleton(logins.data === undefined && fault === undefined);
  const rows = skeleton ? (
    <LoadingRows />
  ) : logins.data === undefined ? undefined : (
    <LoginRows
      logins={logins.data}
      newCredential={newCredential}
      question={question}
      revoke={revoke}
    />
  );
  return (
    <section aria-labelledby="machine-logins-heading" className="space-y-3" ref={section}>
      <div className="space-y-1">
        <Heading id="machine-logins-heading" size="section">
          Live logins
        </Heading>
        <Collapsible onOpenChange={setHowOpen} open={howOpen}>
          <CollapsibleTrigger ref={howTrigger} render={<Button size="sm" variant="link" />}>
            How machine logins work
            {howOpen ? (
              <ChevronDownIcon aria-hidden data-icon="inline-end" />
            ) : (
              <ChevronRightIcon aria-hidden data-icon="inline-end" />
            )}
          </CollapsibleTrigger>
          <CollapsibleContent>
            <p className={textVariants({ tone: "muted" })}>
              Every machine and every pod logged in as you, every service's login and your Dispatch
              sign-ins. A pod logs in as you when the broker's BROKER_POD_OPERATORS maps the pod's
              Kubernetes account to you. A Dispatch sign-in writes in Dispatch and works on Envoy as
              its own session within your projects, with the scopes you approved; it starts no agent
              session and reads no secret. The list shows a login while it is unexpired or a session
              it started still runs: a session outlives its login's expiry. Only you may revoke the
              logins of your machines and your pods, and your Dispatch sign-ins. Anyone signed in
              may revoke a service's login. Revoking a login ends it now: it starts no more
              sessions, and every session it started loses its secrets. Revoking a Dispatch sign-in
              ends it and every token it was given.
            </p>
          </CollapsibleContent>
        </Collapsible>
      </div>
      {refreshFault !== undefined ? (
        <ReadFailure fault={refreshFault} noun="machine logins" />
      ) : null}
      {/* Mounted before its text, so a screen reader reads the text when it comes. */}
      <p className="sr-only" role="status">
        {skeleton ? "Loading machine logins" : ""}
      </p>
      {rows !== undefined ? (
        <div className="overflow-clip rounded-lg border border-border bg-card">
          <Table aria-busy={skeleton}>
            <TableHeader>
              <TableRow>
                {HEADINGS.map((heading) => (
                  <TableHead key={heading} scope="col">
                    {heading}
                  </TableHead>
                ))}
                <TableHead scope="col">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>{rows}</TableBody>
          </Table>
        </div>
      ) : fault !== undefined ? (
        <ReadFailure fault={fault} noun="machine logins" />
      ) : null}
      <RevokeQuestionDialog finalFocus={finalFocus} question={question} revoke={revoke} />
    </section>
  );
});
