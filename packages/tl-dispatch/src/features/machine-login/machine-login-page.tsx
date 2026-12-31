import { textVariants } from "@legion/ui/lib/typography";
import { Button } from "@legion/ui/ui/button";
import { Card } from "@legion/ui/ui/card";
import { Checkbox } from "@legion/ui/ui/checkbox";
import { Heading, HeadingSection, SurfaceTitle } from "@legion/ui/ui/heading";
import { Input } from "@legion/ui/ui/input";
import { Label } from "@legion/ui/ui/label";
import { type ReactNode, type Ref, useEffect, useId, useRef } from "react";
import { WriteFailure } from "@/data/write-failure";
import { apiErrorMessage } from "@/upstream/api";
import {
  ACT_AS_YOU,
  BOX_SIGN_IN_APPROVE,
  machineName,
  shortThumbprint,
  signInScopeChoice,
  signInScopeStartsTicked,
  signInScopes,
  signInScopesText,
} from "@/upstream/logic/machine-login";
import { useDocumentTitle } from "@/upstream/shell";
import { type ApprovalButton, DecisionButtons } from "./decision-buttons";
import { MachineLogins } from "./machine-logins";
import { RecordFacts } from "./record-facts";
import { isBoxApprove, useMachineLogin } from "./use-machine-login";

/** A Dispatch sign-in's scopes: those it asked for, and those this page approved, null where it
 *  approved none here. */
interface SignIn {
  readonly asked: readonly string[];
  readonly approved: readonly string[] | null;
}

/** A scope's box, described by what the scope allows. */
function ScopeCheckbox({
  allows,
  checked,
  label,
  onCheckedChange,
}: {
  allows: string;
  checked: boolean;
  label: string;
  onCheckedChange: (checked: boolean) => void;
}): ReactNode {
  const id = useId();
  return (
    <div>
      <Label>
        <Checkbox aria-describedby={id} checked={checked} onCheckedChange={onCheckedChange} />
        {label}
      </Label>
      <p
        className={textVariants({ className: "mt-1 ml-6", size: "caption", tone: "muted" })}
        id={id}
      >
        {allows}
      </p>
    </div>
  );
}

/** What a pending Dispatch sign-in asks its person to decide: a box for each scope it asked for,
 *  a scope the page does not know drawn as its word, and what an approval allows. */
function SignInConsent({
  asked,
  onTickedChange,
  ticked,
}: {
  asked: readonly string[];
  onTickedChange: (scopes: readonly string[]) => void;
  ticked: readonly string[];
}): ReactNode {
  return (
    <div className="space-y-3">
      {asked.length === 0 ? (
        <p className={textVariants()}>It asks for no scope.</p>
      ) : (
        <fieldset className="space-y-2">
          <legend className={textVariants({ weight: "medium" })}>
            What this session or tool may do
          </legend>
          {asked.map((scope) => {
            const choice = signInScopeChoice(scope);
            return (
              <ScopeCheckbox
                allows={
                  choice?.allows ??
                  "This page does not know what this scope allows: tick it only if you do."
                }
                checked={ticked.includes(scope)}
                key={scope}
                label={choice?.label ?? scope}
                onCheckedChange={(checked) =>
                  onTickedChange(
                    checked ? [...ticked, scope] : ticked.filter((held) => held !== scope)
                  )
                }
              />
            );
          })}
        </fieldset>
      )}
      <p className={textVariants({ weight: "medium" })}>
        {asked.length === 0 ? "Approving" : "Whatever is ticked, approving"} lets this session or
        tool write in Dispatch and work on Envoy as its own session within your projects, and it
        reads no secret{asked.length === 0 ? "." : `; ${ACT_AS_YOU.label} adds acting as you.`}
      </p>
    </div>
  );
}

/** What the page knows of a looked-up login's decision. */
interface DecisionFacts {
  credentialId: string | null;
  event: string;
  host: string;
  reason: string;
  service: string | null;
  signIn: SignIn | null;
}

/** A machine login's decision. */
function loginDecision({ event, host, service }: DecisionFacts): ReactNode {
  if (event !== "approved") {
    return (
      <>
        <span className="capitalize">{event}</span>. {host} is not logged in.
      </>
    );
  }
  return `Approved. ${machineName({ host, service })} can start ${service ? `worker pods as ${service}` : "agent sessions as you"}.`;
}

/** A Dispatch sign-in's decision. One looked up once decided knows only the scopes it asked for,
 *  so it sends the person to the list, which names the approved ones. */
function signInDecision(
  { event, host, reason, service }: DecisionFacts,
  signIn: SignIn
): ReactNode {
  if (event !== "approved") {
    return (
      <>
        <span className="capitalize">{event}</span>. {host} is not signed in to Dispatch.
      </>
    );
  }
  // The reason tells two sign-ins of one host apart.
  const named = `${machineName({ host, service })}${reason === "" ? "" : ` (${reason})`}`;
  return signIn.approved === null
    ? `Approved. ${named} is signed in to Dispatch. It asked for ${signInScopesText(signIn.asked)}; Live logins below names the scopes approved.`
    : `Approved. ${named} is signed in to Dispatch with ${signInScopesText(signIn.approved)}.`;
}

/** The login's decision, in place of the buttons that decide it. */
function Decision(facts: DecisionFacts): ReactNode {
  const { credentialId, signIn } = facts;
  return (
    <div className="space-y-1">
      <p className={textVariants({ weight: "medium" })}>
        {signIn === null ? loginDecision(facts) : signInDecision(facts, signIn)}
      </p>
      {credentialId === null ? null : (
        <p className={textVariants({ tone: "muted" })}>
          Credential{" "}
          <span className={textVariants({ className: "font-mono", size: "caption" })}>
            {credentialId}
          </span>
        </p>
      )}
    </div>
  );
}

/** How a box-approve request ended, by its state. The box is signed in already: the decision
 *  says only whether its sign-in holds approve. */
const BOX_APPROVE_ENDS: Readonly<Record<string, string>> = {
  approved:
    "Approved. This box sign-in was given approve, which it keeps until the sign-in is revoked in Settings.",
  denied: "Denied. This request granted no approve scope.",
  expired: "This request expired before anyone decided it.",
  revoked: "This box sign-in was revoked.",
};

/** A decision in place of the buttons; it takes the focus from the button that made it. */
function Outcome({ children, ref }: { children: ReactNode; ref: Ref<HTMLDivElement> }): ReactNode {
  return (
    <div
      className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      ref={ref}
      tabIndex={-1}
    >
      {children}
    </div>
  );
}

/** The code form's failure line, which the code field names as its description. */
const CODE_ERROR = "machine-code-error";

/** Why Look up waits, which the button names as its description. */
const NO_CODE = "machine-code-missing";

/** Look up as it waits for a code: held, not disabled, so Tab reaches it and it says why, with
 *  the look a disabled primary button has. */
const WAITING_PRIMARY =
  "not-data-loading:aria-disabled:bg-muted not-data-loading:aria-disabled:text-muted-foreground";

/** The person types the code a machine printed, then approves or denies that machine's login.
 *  A Dispatch sign-in is decided here too: its boxes start ticked for the asked scopes the page
 *  knows but `p0`, and Approve sends only ticked scopes the record asked for. So is a box-approve
 *  request, whose one box, approve, starts unticked. */
export function MachineLoginPage(): ReactNode {
  const {
    code,
    typeCode,
    lookUp,
    lookup,
    codeFailure,
    ticked: tickedByPerson,
    tick,
    approve,
    approveWith,
    deny,
    submitGuard,
    view,
  } = useMachineLogin();
  useDocumentTitle("Machine logins · Dispatch");
  const asked = view === undefined ? null : signInScopes(view.record);
  const boxApprove = view !== undefined && isBoxApprove(view.record);
  const ticked = tickedByPerson ?? asked?.filter(signInScopeStartsTicked) ?? [];
  const approval: ApprovalButton = {
    error: approve.error,
    isError: approve.isError,
    isPending: approve.isPending,
    mutate: () =>
      approveWith(
        boxApprove
          ? ticked.filter((scope) => scope === BOX_SIGN_IN_APPROVE.id)
          : asked === null
            ? null
            : ticked.filter((scope) => asked.includes(scope))
      ),
  };
  const codeField = useRef<HTMLInputElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const result = useRef<HTMLDivElement>(null);
  // The page has one field: typing goes there, not to the shortcuts. After the shell focuses main.
  useEffect(() => queueMicrotask(() => codeField.current?.focus()), []);
  // A decision, or the lookup after one, takes away the button that had the focus: the focus goes
  // to the result, else back to the field. Focus the person moved on stays where they put it.
  const decidedHere = view?.decided != null && (approve.isSuccess || deny.isSuccess);
  const settled = decidedHere || lookup.isError;
  useEffect(() => {
    if (!settled) return;
    const at = document.activeElement;
    if (at !== null && at !== document.body && !card.current?.contains(at)) return;
    (result.current ?? codeField.current)?.focus();
  }, [settled]);
  // Approve takes the primary from Look up when it shows; after a decision, a new code does.
  const approvable =
    view?.decided === null && view.record.state === "pending" && view.record.service === null;
  const lookUpLeads = !approvable && (view === undefined || code !== "");
  const lookUpHeld = code === "" || lookup.isPending;
  const needsCode = code === "" && !lookup.isPending;

  return (
    <section className="max-w-180 space-y-8">
      <SurfaceTitle size="page">Machine logins</SurfaceTitle>
      <section aria-labelledby="machine-code-heading" className="space-y-3">
        <Heading id="machine-code-heading" size="section">
          Log in a machine
        </Heading>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            lookUp();
          }}
        >
          <div className="flex flex-col gap-1">
            <Label htmlFor="machine-code">Code shown on the machine</Label>
            <Input
              aria-describedby={codeFailure === null ? undefined : CODE_ERROR}
              aria-invalid={codeFailure === "refused" || undefined}
              autoComplete="off"
              className="font-mono"
              id="machine-code"
              onChange={(event) => typeCode(event.target.value)}
              placeholder="XXXX-XXXX"
              ref={codeField}
              value={code}
            />
          </div>
          <Button
            aria-describedby={needsCode ? NO_CODE : undefined}
            aria-disabled={lookUpHeld || undefined}
            className={lookUpLeads ? WAITING_PRIMARY : undefined}
            data-disabled={lookUpHeld || undefined}
            loading={lookup.isPending}
            type="submit"
            variant={lookUpLeads ? "default" : "outline"}
          >
            Look up
          </Button>
          {needsCode ? (
            <span className="sr-only" id={NO_CODE}>
              Enter the code shown on the machine.
            </span>
          ) : null}
        </form>
        {lookup.isError ? (
          <WriteFailure
            anew="Look up sends the code in the field as a new lookup."
            error={lookup.error}
            id={CODE_ERROR}
            refused={(error) => apiErrorMessage(error, "Could not look up that code.")}
            what="the lookup of that code"
          />
        ) : null}
        {view === undefined ? null : (
          <Card className="px-4" ref={card}>
            {/* The login's own heading ranks under the section's. */}
            <HeadingSection>
              <RecordFacts
                boxKey={
                  boxApprove && typeof view.record.thumbprint === "string"
                    ? shortThumbprint(view.record.thumbprint)
                    : null
                }
                record={view.record}
                signIn={asked !== null}
              />
            </HeadingSection>
            {asked !== null && view.record.state === "pending" ? (
              <SignInConsent asked={asked} onTickedChange={tick} ticked={ticked} />
            ) : null}
            {boxApprove && view.record.state === "pending" ? (
              <ScopeCheckbox
                allows={BOX_SIGN_IN_APPROVE.allows}
                checked={ticked.includes(BOX_SIGN_IN_APPROVE.id)}
                label={BOX_SIGN_IN_APPROVE.label}
                onCheckedChange={(checked) => tick(checked ? [BOX_SIGN_IN_APPROVE.id] : [])}
              />
            ) : null}
            {boxApprove && view.record.state !== "pending" ? (
              <Outcome ref={result}>
                <p className={textVariants({ weight: "medium" })}>
                  {BOX_APPROVE_ENDS[view.record.state]}
                </p>
              </Outcome>
            ) : view.record.state === "expired" ? (
              <p className={textVariants({ weight: "medium" })}>
                This login expired before anyone decided it.
              </p>
            ) : view.decided !== null ? (
              <Outcome ref={result}>
                <Decision
                  credentialId={view.decided.credential_id}
                  event={view.decided.event}
                  host={view.record.identifiers?.[0] ?? ""}
                  reason={view.record.reason}
                  service={view.record.service}
                  signIn={
                    asked === null
                      ? null
                      : {
                          asked,
                          approved:
                            approve.data == null ? null : (approve.variables?.scopes ?? null),
                        }
                  }
                />
              </Outcome>
            ) : view.record.state === "pending" ? (
              <DecisionButtons
                approve={approvable ? approval : undefined}
                deny={deny}
                submitGuard={submitGuard}
              />
            ) : null}
          </Card>
        )}
      </section>
      <MachineLogins newCredential={approve.data?.credential_id ?? undefined} />
    </section>
  );
}
