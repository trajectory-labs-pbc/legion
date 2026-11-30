import { SettingsSection } from "@legion/ui/blocks/settings-section";
import { Alert, AlertDescription, AlertTitle } from "@legion/ui/components/alert";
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
import { Button } from "@legion/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@legion/ui/components/card";
import { Checkbox } from "@legion/ui/components/checkbox";
import { CodeBlock, CodeBlockContent } from "@legion/ui/components/code-block";
import { Fact, FactList } from "@legion/ui/components/fact";
import { Input } from "@legion/ui/components/input";
import { Label } from "@legion/ui/components/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@legion/ui/components/table";
import { textVariants } from "@legion/ui/lib/typography";
import { type FormEvent, type ReactNode, useState } from "react";
import {
  type AgentToken,
  type AgentTokens,
  BOTH_SCOPES,
  DISPATCH_SCOPES,
  type DispatchScope,
  type DispatchTokenScope,
  heldScopes,
  scopesAfterChoice,
  useAgentTokens,
} from "@/data/agent-tokens";
import { ReadFailure, readFailureOf } from "@/data/read-failure";
import { TableSkeleton } from "@/loading/table-skeleton";
import { FailedWriteAlert } from "@/parts/failed-write";
import { PhoneRows, RowSheet } from "@/parts/revocable";
import { MD_VIEWPORT_QUERY, useCopyFeedback, useMediaQuery } from "@/upstream/shell";
import { Timestamp } from "@/upstream/widgets/timestamp";

const HEADINGS = ["Name", "Token", "Created", "Last used", "What it may do"] as const;
const MUTED = textVariants({ tone: "muted" });
// A cell holds one line, cut where it must (LR1).
const CUT = "max-w-0 truncate";
const BODY = textVariants({ tone: "muted", className: "max-w-prose" });

/** A word a token's scopes can hold, as its checkbox reads it: what the reader ticks, and the line
 *  under it saying what a token holding it may do. */
interface TokenScope<Id extends DispatchTokenScope> {
  readonly id: Id;
  readonly label: string;
  readonly allows: string;
}

const ACT_AS_YOU: TokenScope<"person"> = {
  allows: "Reads and writes as you: issues, comments, asks, documents and messages.",
  id: "person",
  label: "Act as you",
};

const APPROVE: TokenScope<"approve"> = {
  allows:
    "Reviews documents, answers approvals and keeps decisions for you, and approves the credentials agents ask you for.",
  id: "approve",
  label: "Approve and control credentials",
};

const READ_ONLY: TokenScope<"read"> = {
  allows: "Only reads: Dispatch refuses it every write, whatever else it holds.",
  id: "read",
  label: "Read only",
};

/** The two scopes a writing token's row offers. No row offers Read only: no token that writes
 *  becomes read only, since the server refuses it and a person makes a new token for that. */
const WRITING_SCOPES: readonly TokenScope<DispatchScope>[] = [ACT_AS_YOU, APPROVE];

/** Every word the mint form offers, in the order it shows them. */
const MINT_SCOPES: readonly TokenScope<DispatchTokenScope>[] = [ACT_AS_YOU, APPROVE, READ_ONLY];

/** The scope boxes `offered`, for a token's row and for the mint form. `subject` names whose
 *  they are, so one row's boxes are told from another's by name. */
function TokenScopeChoices<Id extends DispatchTokenScope>({
  chosen,
  disabled,
  offered,
  onChoose,
  subject,
}: {
  chosen: readonly Id[];
  disabled: boolean;
  offered: readonly TokenScope<Id>[];
  onChoose: (scopes: Id[]) => void;
  subject: string;
}): ReactNode {
  const ids = offered.map((scope) => scope.id);
  return (
    <div className="flex flex-col gap-2">
      {offered.map((scope) => (
        <div className="flex flex-col gap-0.5" key={scope.id}>
          <Label>
            <Checkbox
              aria-label={`${scope.label} (${subject})`}
              checked={chosen.includes(scope.id)}
              disabled={disabled}
              onCheckedChange={(ticked) =>
                onChoose(scopesAfterChoice(ids, chosen, scope.id, ticked))
              }
            />
            {scope.label}
          </Label>
          <p
            className={textVariants({ className: "max-w-xs pl-6", size: "caption", tone: "muted" })}
          >
            {scope.allows}
          </p>
        </div>
      ))}
    </div>
  );
}

/** A read-only token's scopes, as words with no box: they never change, so a person makes a new
 *  token instead. */
function ReadOnlyScopes({
  held,
  subject,
}: {
  held: readonly DispatchTokenScope[];
  subject: string;
}): ReactNode {
  return (
    <ul aria-label={`What ${subject} may do`} className="flex flex-col gap-1">
      {MINT_SCOPES.filter((scope) => held.includes(scope.id)).map((scope) => (
        <li key={scope.id}>{scope.label}</li>
      ))}
    </ul>
  );
}

type Ask = ReturnType<typeof createAlertDialogHandle<AgentToken>>;

/** What a token may do, on one line: its scopes' names. */
const scopeLine = (token: AgentToken): string =>
  MINT_SCOPES.filter((scope) => heldScopes(token.scopes).includes(scope.id))
    .map((scope) => scope.label)
    .join(" · ") || "Nothing";

const lastUsed = (token: AgentToken): ReactNode =>
  token.last_used_at === null ? "Never used" : <Timestamp at={token.last_used_at} />;

/** A token's Revoke, the outline button every revocable row has; it asks first. */
function RevokeToken({
  list,
  revokeAsk,
  token,
}: {
  list: AgentTokens;
  revokeAsk: Ask;
  token: AgentToken;
}): ReactNode {
  if (token.revoked_at !== null) return <span className={MUTED}>Revoked</span>;
  return (
    <AlertDialogTrigger
      handle={revokeAsk}
      payload={token}
      render={
        <Button
          aria-label={`Revoke ${token.name}`}
          disabled={list.revoking}
          size="sm"
          variant="outline"
        />
      }
    >
      Revoke
    </AlertDialogTrigger>
  );
}

/** One token's details: its prefix, when it was made and last used, what it may do with each
 *  scope's box and the line saying what it allows, and its Revoke. */
function TokenDetails({
  list,
  revokeAsk,
  token,
}: {
  list: AgentTokens;
  revokeAsk: Ask;
  token: AgentToken;
}): ReactNode {
  const held = heldScopes(token.scopes);
  return (
    <>
      <FactList className="sm:grid-cols-1">
        <Fact label="Token">
          <span className={textVariants({ className: "font-mono", size: "caption" })}>
            {`dsp_${token.prefix}…`}
          </span>
        </Fact>
        <Fact label="Created">
          <Timestamp at={token.created_at} />
        </Fact>
        <Fact label="Last used">{lastUsed(token)}</Fact>
      </FactList>
      {held.includes("read") ? (
        <ReadOnlyScopes held={held} subject={token.name} />
      ) : (
        <TokenScopeChoices
          chosen={DISPATCH_SCOPES.filter((scope) => held.includes(scope))}
          disabled={token.revoked_at !== null || list.settingScopes}
          offered={WRITING_SCOPES}
          onChoose={(scopes) => list.setScopes(token, scopes)}
          subject={token.name}
        />
      )}
      <div className="flex">
        <RevokeToken list={list} revokeAsk={revokeAsk} token={token} />
      </div>
    </>
  );
}

function TokenRows({
  list,
  onOpen,
  revokeAsk,
}: {
  list: AgentTokens;
  onOpen: (token: AgentToken) => void;
  revokeAsk: Ask;
}) {
  const rows = list.tokens.data ?? [];
  if (rows.length === 0) {
    return (
      <TableRow>
        <TableCell className={MUTED} colSpan={HEADINGS.length + 1}>
          No agent tokens yet.
        </TableCell>
      </TableRow>
    );
  }
  return rows.map((token) => (
    <TableRow key={token.id}>
      <TableCell className={textVariants({ className: CUT, weight: "medium" })}>
        {/* The name opens the token's details, where what it may do is changed. */}
        <button
          aria-haspopup="dialog"
          className="max-w-full truncate rounded-sm text-left hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          onClick={() => onOpen(token)}
          type="button"
        >
          {token.name}
        </button>
      </TableCell>
      <TableCell className={textVariants({ className: "font-mono", size: "caption" })}>
        {`dsp_${token.prefix}…`}
      </TableCell>
      <TableCell className={MUTED}>
        <Timestamp at={token.created_at} />
      </TableCell>
      <TableCell className={MUTED}>{lastUsed(token)}</TableCell>
      <TableCell className={textVariants({ className: CUT, size: "caption", tone: "muted" })}>
        {scopeLine(token)}
      </TableCell>
      <TableCell className="text-right">
        <RevokeToken list={list} revokeAsk={revokeAsk} token={token} />
      </TableCell>
    </TableRow>
  ));
}

/** What the page says of a mint whose answer was lost, and the offer to replace the token it
 *  made: once the list is read again, the one live token of that label made since the press, or
 *  each of several to pick from, and never an older one of the same label. */
function LostMintNote({ list, replaceAsk }: { list: AgentTokens; replaceAsk: Ask }): ReactNode {
  const { candidates, lost, replacing } = list;
  if (lost === null) return null;
  const replaceButton = (token: AgentToken, text: string) => (
    <AlertDialogTrigger
      handle={replaceAsk}
      key={token.id}
      payload={token}
      render={<Button disabled={replacing} size="sm" variant="outline" />}
    >
      {text}
    </AlertDialogTrigger>
  );
  let offer: ReactNode;
  if (!lost.listed) {
    offer = <p>Looking for it…</p>;
  } else if (candidates.length === 0) {
    offer = (
      <p>
        No live token “{lost.label}” made since you pressed New token is listed, so none was
        revoked.
      </p>
    );
  } else if (candidates.length === 1 && candidates[0] !== undefined) {
    offer = <div>{replaceButton(candidates[0], "Revoke it and mint another")}</div>;
  } else {
    offer = (
      <>
        <p>
          {candidates.length} live tokens “{lost.label}” were made since you pressed New token. Pick
          the one to revoke:
        </p>
        <div className="flex flex-wrap gap-2">
          {candidates.map((token) =>
            replaceButton(
              token,
              `Revoke the one created ${new Date(token.created_at).toLocaleString()}`
            )
          )}
        </div>
      </>
    );
  }
  return (
    <Alert>
      <AlertTitle>
        Token “{lost.label}” was made, but Dispatch lost its answer, so it may take a moment to
        appear. Its value is shown only once and was lost with the answer, so revoke it and mint
        another.
      </AlertTitle>
      <AlertDescription className="flex flex-col gap-2">{offer}</AlertDescription>
    </Alert>
  );
}

/** The token just minted, shown this once, with its Copy and the two ways to give it to an
 *  agent: the envoy config's dispatch section, or two environment variables. */
function ShownToken({ token }: { token: string }): ReactNode {
  const { copy, status } = useCopyFeedback();
  const origin = window.location.origin;
  const config = JSON.stringify({ dispatch: { enabled: true, serverUrl: origin, token } }, null, 2);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Copy this token now. It will not be shown again.</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <CodeBlock className="min-w-0 flex-1">
            <CodeBlockContent wrap>{token}</CodeBlockContent>
          </CodeBlock>
          <Button onClick={() => copy(token)} variant="outline">
            Copy token
          </Button>
        </div>
        <p aria-live="polite" className={textVariants({ size: "caption" })}>
          {status === "idle" ? null : status === "copied" ? (
            "Copied"
          ) : (
            <span className="text-danger">Copy failed - select the text</span>
          )}
        </p>
        <p className={BODY}>
          Put this in <code>~/.config/legion/envoy.json</code>:
        </p>
        <CodeBlock size="sm">
          <CodeBlockContent>{config}</CodeBlockContent>
        </CodeBlock>
        <p className={BODY}>
          If the file exists, replace its <code>dispatch</code> section with this one and keep the
          rest. A session under a named omp profile, or with <code>CLAUDE_CONFIG_DIR</code> set,
          reads the <code>envoy.json</code> in that directory instead; any other session reads the
          file <code>ENVOY_CONFIG_FILE</code> names when it is set.
        </p>
        <p className={BODY}>Or set these environment variables:</p>
        <CodeBlock size="sm">
          <CodeBlockContent>{`DISPATCH_URL=${origin}\nDISPATCH_TOKEN=${token}`}</CodeBlockContent>
        </CodeBlock>
      </CardContent>
    </Card>
  );
}

/**
 * The reader's agent tokens: each token's prefix, when it was made and last used, and what it may
 * do, on one line with its Revoke; then the form that mints one. A token's name opens its details
 * in a sheet, where its scopes' boxes are. Below 768 px each token is a line of its name and when
 * it was last used, which opens the same sheet (LR2). A minted token's value is shown once, and a
 * mint whose answer was lost is offered for replacing.
 */
export function AgentTokensSection(): ReactNode {
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<readonly DispatchTokenScope[]>(BOTH_SCOPES);
  const [revokeAsk] = useState(createAlertDialogHandle<AgentToken>);
  const [replaceAsk] = useState(createAlertDialogHandle<AgentToken>);
  const wide = useMediaQuery(MD_VIEWPORT_QUERY);
  // The token whose details the sheet shows; it closes once the token leaves the list.
  const [openId, setOpenId] = useState<string | undefined>(undefined);
  const list = useAgentTokens(() => {
    setName("");
    setScopes(BOTH_SCOPES);
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    list.mint(name, scopes);
  };
  const fault = readFailureOf(list.tokens);
  const opened = list.tokens.data?.find((token) => token.id === openId);
  const open = (token: AgentToken) => setOpenId(token.id);

  return (
    <SettingsSection
      description="Create a token for an agent you run. Its writes are attributed to you."
      id="agent-tokens"
      title="Agent tokens"
    >
      {list.tokens.data === undefined ? (
        fault === undefined ? (
          <TableSkeleton headings={[...HEADINGS, ""]} label="Loading agent tokens" />
        ) : (
          <ReadFailure fault={fault} noun="agent tokens" />
        )
      ) : !wide ? (
        <PhoneRows
          empty="No agent tokens yet."
          end={(token) => <span className={MUTED}>{lastUsed(token)}</span>}
          label="Agent tokens"
          name={(token) => token.name}
          onOpen={open}
          rowKey={(token) => token.id}
          rows={list.tokens.data}
        />
      ) : (
        <Table>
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
          <TableBody>
            <TokenRows list={list} onOpen={open} revokeAsk={revokeAsk} />
          </TableBody>
        </Table>
      )}
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex min-w-40 flex-1 flex-col gap-1">
            <Label htmlFor="agent-token-name">Token label</Label>
            <Input
              id="agent-token-name"
              onChange={(event) => {
                list.forgetLostMint();
                setName(event.target.value);
              }}
              placeholder="Architect"
              required
              value={name}
            />
          </div>
          <Button loading={list.minting} type="submit" variant="outline">
            New token
          </Button>
        </div>
        <TokenScopeChoices
          chosen={scopes}
          disabled={list.minting}
          offered={MINT_SCOPES}
          onChoose={setScopes}
          subject="new token"
        />
      </form>
      <RowSheet
        onClose={() => setOpenId(undefined)}
        open={opened !== undefined}
        title={opened?.name ?? ""}
      >
        {opened === undefined ? null : (
          <TokenDetails list={list} revokeAsk={revokeAsk} token={opened} />
        )}
      </RowSheet>
      <LostMintNote list={list} replaceAsk={replaceAsk} />
      {list.mintFailure === undefined ? null : <FailedWriteAlert failure={list.mintFailure} />}
      {list.shown === undefined ? null : (
        <ShownToken key={list.shown.id} token={list.shown.token} />
      )}
      <AlertDialog handle={revokeAsk}>
        {({ payload: token }) =>
          token === undefined ? null : (
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Revoke {token.name}?</AlertDialogTitle>
                <AlertDialogDescription>
                  Agents using this token will stop working immediately.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => list.revoke(token)} variant="destructive">
                  Revoke
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          )
        }
      </AlertDialog>
      <AlertDialog handle={replaceAsk}>
        {({ payload: token }) =>
          token === undefined ? null : (
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  Revoke “{token.name}”, created {new Date(token.created_at).toLocaleString()}?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  Agents using it stop working at once, and a new token “{token.name}” is minted in
                  its place.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => list.replaceLost(token)} variant="destructive">
                  Revoke and mint another
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          )
        }
      </AlertDialog>
    </SettingsSection>
  );
}
