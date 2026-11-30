import { FilterChip, FilterChips } from "@legion/ui/blocks/filter-chips";
import { ListRow } from "@legion/ui/blocks/list-row";
import { Alert, AlertAction, AlertTitle } from "@legion/ui/components/alert";
import { Badge } from "@legion/ui/components/badge";
import { Button } from "@legion/ui/components/button";
import { Input } from "@legion/ui/components/input";
import { Kbd, KbdSequence } from "@legion/ui/components/kbd";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { CircleHelpIcon, ListFilterIcon } from "lucide-react";
import { Fragment, type ReactNode, useId, useLayoutEffect, useRef, useState } from "react";

import { rowChips } from "@/commands/key-chips";
import { ReadFailure } from "@/data/read-failure";
import { filterChipsOf, OPERATOR_FORMS, STATUS_OPTIONS } from "@/data/search-filters";
import { actorActText, answerHeadOf, askStateText, hitOf } from "@/data/search-hit";
import type {
  CommandRow,
  CommandSection,
  HitGroup,
  PaletteMessage,
  PaletteRow,
  ResultRow,
  SearchBarFilters,
  SearchPaletteModel,
} from "@/data/search-palette";
import { StatusGlyph, statusLabel } from "@/parts/status";
import { HeaderButton } from "@/parts/view-header";
import { MarkdownBody } from "@/upstream/widgets/markdown-body";
import {
  AskResolutionLine,
  DeletedBody,
  EditedMark,
  MarkdownPreview,
  ReferenceHostIs,
  RefKindIcon,
} from "@/upstream/widgets/search-hit";
import { Timestamp } from "@/upstream/widgets/timestamp";

const CAPTION_MUTED = textVariants({ size: "caption", tone: "muted" });
/** The matched words of a hit: the full ink on the selected row's fill, which holds its contrast
 *  in both schemes; amber is the needs-you mark's alone, and the browser's own yellow is no token. */
const HIGHLIGHT = cn(
  textVariants({ weight: "medium" }),
  "rounded-sm bg-row-selected text-foreground no-underline"
);

/**
 * The palette's rows and everything drawn around its box: the scope line above it (`head`), and
 * below it the filters, the operator forms, the list and what the palette says (`body`). The box
 * and its keys are the entry's (`src/shell/search-palette.tsx`); this is its own chunk.
 */
export function PaletteView({
  model,
  part,
}: {
  model: SearchPaletteModel;
  part: "head" | "body";
}): ReactNode {
  return part === "head" ? <ScopeLine model={model} /> : <PaletteBody model={model} />;
}

/** What the palette acts on, with the two keys that move it; none where the page names nothing. */
function ScopeLine({ model }: { model: SearchPaletteModel }): ReactNode {
  const { text, canNarrow, canWiden } = model.scope;
  if (text === undefined) return null;
  return (
    <div
      className={cn(
        textVariants({ size: "caption" }),
        "flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-3 py-2"
      )}
      data-testid="search-scope"
      role="status"
    >
      <span className="min-w-0">
        Acting on{" "}
        <span className={textVariants({ size: "caption", weight: "medium" })}>{text}</span>
      </span>
      {canNarrow ? (
        <span className={cn(CAPTION_MUTED, "inline-flex items-center gap-1")}>
          <Kbd>Tab</Kbd>
          for the block you are writing in
        </span>
      ) : null}
      {canWiden ? (
        <span className={cn(CAPTION_MUTED, "inline-flex items-center gap-1")}>
          <Kbd>Backspace</Kbd>
          for the whole project
        </span>
      ) : null}
    </div>
  );
}

function PaletteBody({ model }: { model: SearchPaletteModel }): ReactNode {
  const listRef = useRef<HTMLDivElement>(null);
  const activeId = model.activeId;
  // The focus stays in the box, so the list brings the highlighted row into its own view, and
  // again when its height changes under a row that did not move.
  useLayoutEffect(() => {
    if (activeId === undefined) return;
    const keepInView = () => {
      document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
    };
    keepInView();
    const list = listRef.current;
    if (list === null) return;
    const sizes = new ResizeObserver(keepInView);
    sizes.observe(list);
    return () => sizes.disconnect();
  }, [activeId]);
  const [helping, setHelping] = useState(false);
  const helpId = useId();
  return (
    <>
      <Filters
        filters={model.filters}
        help={
          <Button
            aria-controls={helpId}
            aria-expanded={helping}
            aria-label="What the words can do"
            data-hit-area
            onClick={() => setHelping(!helping)}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <CircleHelpIcon aria-hidden />
          </Button>
        }
        model={model}
      />
      {helping || model.degraded ? (
        <div className="shrink-0 border-b border-border">
          {helping ? <Operators id={helpId} inUse={model.operators} /> : null}
          {model.degraded ? (
            <p
              className={cn(CAPTION_MUTED, "px-gutter py-2")}
              data-testid="search-degraded"
              role="status"
            >
              Searching words only: meaning search is not running, so a hit that uses other words
              may be missing.
            </p>
          ) : null}
        </div>
      ) : null}
      {model.rows.length === 0 ? null : (
        <div
          className="min-h-20 flex-1 overflow-y-auto py-1"
          id="search-results"
          ref={listRef}
          role="listbox"
        >
          {model.head.map((section) => (
            <Section
              activeId={activeId}
              key={section.id}
              onSelect={model.select}
              section={section}
            />
          ))}
          {model.hits.map((group) => (
            <Hits activeId={activeId} group={group} key={group.id} onSelect={model.select} />
          ))}
          {model.foot.map((section) => (
            <Section
              activeId={activeId}
              key={section.id}
              onSelect={model.select}
              section={section}
            />
          ))}
        </div>
      )}
      {model.said.map((said, index) => (
        <Fragment key={index}>{said}</Fragment>
      ))}
      <Message message={model.message} />
      <KeyHints />
    </>
  );
}

/** One row of the list: an option the arrows highlight with the box keeping the focus. */
function Option({
  active,
  children,
  row,
  onSelect,
  ...rest
}: {
  active: boolean;
  row: PaletteRow;
  onSelect: (row: PaletteRow) => void;
  children: {
    title: ReactNode;
    description?: ReactNode;
    leading?: ReactNode;
    end?: ReactNode;
    className?: string;
  };
} & Record<`data-${string}`, string | undefined>): ReactNode {
  return (
    <ListRow
      {...rest}
      aria-selected={active}
      className={children.className}
      description={children.description}
      end={children.end}
      highlighted={active}
      id={row.id}
      leading={children.leading}
      onClick={() => onSelect(row)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(row);
        }
      }}
      role="option"
      tabIndex={-1}
      title={children.title}
    />
  );
}

/** A heading over a run of rows; the run is a group it names. */
function GroupHeading({ id, children }: { id: string; children: ReactNode }): ReactNode {
  return (
    // Hidden, as the group below takes its name from it: a reader would hear it twice.
    <div
      aria-hidden="true"
      className={cn(CAPTION_MUTED, "flex h-8 min-w-0 items-center gap-2 px-gutter")}
      id={id}
      role="presentation"
    >
      {children}
    </div>
  );
}

function Section({
  activeId,
  onSelect,
  section,
}: {
  activeId: string | undefined;
  onSelect: (row: PaletteRow) => void;
  section: CommandSection;
}): ReactNode {
  if (section.rows.length === 0) return null;
  return (
    <>
      <GroupHeading id={section.id}>{section.label}</GroupHeading>
      <fieldset aria-labelledby={section.id} className="min-w-0">
        {section.rows.map((row) => (
          <Option active={row.id === activeId} key={row.id} onSelect={onSelect} row={row}>
            {commandRowParts(row)}
          </Option>
        ))}
      </fieldset>
    </>
  );
}

function commandRowParts(row: CommandRow) {
  switch (row.kind) {
    case "action":
      return {
        title: row.action.label,
        end: rowChips(row.action.keys).map((steps) => (
          <KbdSequence key={steps.flat().join(" ")} steps={steps} />
        )),
      };
    case "project":
      return {
        title: row.project.name,
        end: <span className={CAPTION_MUTED}>{row.project.key}</span>,
      };
    case "recent":
      return { title: row.item.label };
    case "offer":
      return { title: row.label };
  }
}

/** The hits of one issue or document, dimmed for a done issue. An issue whose own text matched is
 *  that hit's row; otherwise a heading names the issue or the document, and its hits follow. */
function Hits({
  activeId,
  group,
  onSelect,
}: {
  activeId: string | undefined;
  group: HitGroup;
  onSelect: (row: PaletteRow) => void;
}): ReactNode {
  const lead = group.leads ? group.rows[0] : undefined;
  return (
    <>
      {lead === undefined ? (
        <GroupHeading id={group.id}>
          {group.status === undefined ? null : <StatusGlyph status={group.status} />}
          <span className={textVariants({ size: "caption", weight: "medium" })}>{group.key}</span>
          <span className="min-w-0 flex-1 truncate">{group.name}</span>
          {group.status === undefined ? null : <span>{statusLabel(group.status)}</span>}
        </GroupHeading>
      ) : null}
      <fieldset
        aria-label={`${group.key ?? ""}: ${group.name ?? ""}`}
        className="min-w-0"
        data-status={group.status}
      >
        {group.rows.map((row) => (
          <HitOption
            active={row.id === activeId}
            group={group}
            issueRow={row === lead}
            key={row.id}
            onSelect={onSelect}
            row={row}
          />
        ))}
      </fieldset>
    </>
  );
}

/**
 * One hit as a row: a 16 px glyph, then its text with the matched words marked. The issue's own
 * hit is the issue's row: its status glyph, its key, its text, its status word. A hit in a
 * document under an issue names the document first, quietly.
 */
function HitOption({
  active,
  group,
  issueRow,
  onSelect,
  row,
}: {
  active: boolean;
  group: HitGroup;
  issueRow: boolean;
  onSelect: (row: PaletteRow) => void;
  row: ResultRow;
}): ReactNode {
  const { result } = row;
  const hit = hitOf(result);
  const ask = result.ask;
  const status = issueRow ? group.status : undefined;
  const text =
    hit.deleted === null ? (
      <MarkdownPreview
        highlightClassName={HIGHLIGHT}
        lines={1}
        markdown={hit.snippet}
        source={hit.record}
        surface="search-result"
        tree={result.snippet_tree}
      />
    ) : (
      <DeletedBody deleted={hit.deleted} />
    );
  // The document's name, where the group is not the document already.
  const document =
    result.artifact !== undefined && result.owner.kind === "issue"
      ? result.artifact.name
      : undefined;
  const lead = issueRow ? group.key : document;
  return (
    // A row is one control: a click or Enter anywhere in it opens what it found, so nothing in it
    // is a link of its own.
    <ReferenceHostIs host="control">
      <Option
        active={active}
        data-dispatch-ref={hit.trigger?.["data-dispatch-ref"]}
        data-muted={group.muted ? "" : undefined}
        onSelect={onSelect}
        row={row}
      >
        {{
          className: group.muted ? "text-muted-foreground" : undefined,
          leading:
            status !== undefined ? (
              <StatusGlyph status={status} />
            ) : hit.kind === undefined ? undefined : (
              // The glyph names the kind, as the chip beside it once did.
              <span aria-label={hit.kindText} className="flex" role="img">
                <RefKindIcon kind={hit.kind} />
              </span>
            ),
          title:
            lead === undefined ? (
              text
            ) : (
              <span className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 text-muted-foreground">{lead}</span>
                <span className="min-w-0 truncate">{text}</span>
              </span>
            ),
          description: ask === undefined ? undefined : <AskLine ask={ask} source={hit.record} />,
          end: (
            <>
              <EditedMark at={result.edited_at} deleted={hit.deleted} />
              {status === undefined ? null : (
                <span className={CAPTION_MUTED}>{statusLabel(status)}</span>
              )}
            </>
          ),
        }}
      </Option>
    </ReferenceHostIs>
  );
}

/** Where an ask hit stands: its state, who closed it, and its latest answer, all on one line. */
function AskLine({
  ask,
  source,
}: {
  ask: NonNullable<ResultRow["result"]["ask"]>;
  source: ReturnType<typeof hitOf>["record"];
}): ReactNode {
  const answer = ask.state === "open" ? undefined : ask.answer;
  const resolution = ask.resolution;
  const head = answerHeadOf(ask);
  const chosen = answer?.selected ?? [];
  return (
    <span data-testid="search-ask-status">
      <Badge variant="muted">{askStateText(ask)}</Badge>{" "}
      {ask.state === "resolved" && resolution !== undefined ? (
        <>
          <AskResolutionLine agent="static" resolution={resolution} /> ·{" "}
          <Timestamp at={resolution.at} />{" "}
        </>
      ) : null}
      {answer === undefined ? null : (
        <>
          {actorActText(answer.user, answer.act)} · <Timestamp at={answer.at} /> ·{" "}
          {chosen.length === 0
            ? "No option chosen"
            : [
                "Chose ",
                ...chosen.map((label, index) => (
                  <Fragment key={label}>
                    {index === 0 ? null : ", "}
                    <MarkdownBody
                      markdown={label}
                      source={source}
                      surface="search-ask-chosen-options"
                      tree={answer.selected_trees?.[index]}
                      variant="inline"
                    />
                  </Fragment>
                )),
              ]}
        </>
      )}
      {head === undefined ? null : (
        <>
          {" — "}
          <MarkdownPreview
            lines={1}
            markdown={head.markdown}
            source={source}
            surface="search-ask-status"
            tree={head.tree}
          />
        </>
      )}
    </span>
  );
}

type FilterName = "project" | "status" | "author" | "updatedSince";

const FILTER_FIELDS: readonly { name: FilterName; label: string }[] = [
  { label: "Project", name: "project" },
  { label: "Status", name: "status" },
  { label: "Author", name: "author" },
  { label: "Updated since", name: "updatedSince" },
];

/**
 * The filters as one row (LR9): a chip for each one set, then the Filter button, which lists the
 * fields not set and then the chosen field's values, in the row itself: the palette's rows are its
 * dialog's options, and a menu's would join the rows the arrows walk. `help` sits at the row's end.
 */
function Filters({
  filters,
  help,
  model,
}: {
  filters: SearchBarFilters;
  help: ReactNode;
  model: SearchPaletteModel;
}): ReactNode {
  // What the picker shows: the fields, one field's values, or nothing.
  const [picking, setPicking] = useState<"fields" | FilterName | undefined>(undefined);
  const [author, setAuthor] = useState("");
  const dayId = useId();
  const set = (patch: SearchBarFilters) => {
    setPicking(undefined);
    model.setFilters({ ...filters, ...patch });
  };
  // An author is taken on Enter or when the box is left, so a half-typed login never searches.
  const takeAuthor = () => {
    const typed = author.trim();
    if (typed !== "") {
      setAuthor("");
      set({ author: typed });
    }
  };
  const unset = FILTER_FIELDS.filter(({ name }) => filters[name] === undefined);
  const choice = (text: string, onPick: () => void) => (
    <Button
      data-hit-area
      key={text}
      // The press keeps the focus where it is, so the row does not move under the pointer.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onPick}
      size="sm"
      type="button"
      variant="ghost"
    >
      {text}
    </Button>
  );
  const values = (
    emptyText: string,
    options: readonly { text: string; value: string }[],
    name: "project" | "status"
  ) =>
    options.length === 0 ? (
      <span className={CAPTION_MUTED}>{emptyText}</span>
    ) : (
      options.map(({ text, value }) => choice(text, () => set({ [name]: value })))
    );
  return (
    <div className="shrink-0" data-testid="search-filters">
      <FilterChips end={help}>
        {filterChipsOf(filters).map((chip) => (
          <FilterChip
            field={chip.field}
            key={chip.name}
            onRemove={() => set({ [chip.name]: undefined })}
            operator={chip.operator}
            value={chip.value}
          />
        ))}
        {unset.length === 0 ? null : (
          <HeaderButton
            aria-expanded={picking !== undefined}
            icon={ListFilterIcon}
            label="Filter"
            onClick={() => setPicking(picking === undefined ? "fields" : undefined)}
            type="button"
          />
        )}
        {picking === "fields"
          ? unset.map(({ label, name }) => choice(label, () => setPicking(name)))
          : null}
        {picking === "project"
          ? values(
              "No projects yet",
              model.projects.map((project) => ({ text: project.key, value: project.key })),
              "project"
            )
          : null}
        {picking === "status" ? values("No statuses", STATUS_OPTIONS, "status") : null}
        {picking === "author" ? (
          <Input
            aria-label="Author"
            autoFocus
            className="w-32"
            onBlur={takeAuthor}
            onChange={(event) => setAuthor(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                takeAuthor();
              }
            }}
            placeholder="Author"
            type="search"
            value={author}
          />
        ) : null}
        {picking === "updatedSince" ? (
          // A browser draws an empty date box as its own format alone, so the words stay beside it.
          <label className={cn(CAPTION_MUTED, "inline-flex items-center gap-2")} htmlFor={dayId}>
            Updated since
            <Input
              className="w-auto"
              id={dayId}
              onChange={(event) => {
                if (event.target.value !== "") set({ updatedSince: event.target.value });
              }}
              type="date"
              value=""
            />
          </label>
        ) : null}
      </FilterChips>
    </div>
  );
}

/** What the words can do, and which of it this query does: the search's own reading of it. */
function Operators({ id, inUse }: { id: string; inUse: readonly string[] }): ReactNode {
  return (
    <ul
      aria-label="What the words can do"
      className={cn(CAPTION_MUTED, "flex flex-wrap items-center gap-x-4 gap-y-1 px-gutter py-2")}
      data-testid="search-operators"
      id={id}
    >
      {OPERATOR_FORMS.map(({ form, name, what }) => {
        const used = inUse.includes(name);
        return (
          <li
            className="inline-flex items-center gap-1.5"
            data-in-use={used}
            data-operator={name}
            key={name}
          >
            <code className="rounded-sm bg-muted px-1">{form}</code>
            <span>{what}</span>
            {used ? (
              <Badge data-testid={`search-operator-in-use-${name}`} variant="secondary">
                in use
              </Badge>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** The one line the palette says under its list. */
function Message({ message }: { message: PaletteMessage | undefined }): ReactNode {
  if (message === undefined) return null;
  const line = (text: ReactNode) => (
    <p className={cn(CAPTION_MUTED, "shrink-0 px-3 py-3")}>{text}</p>
  );
  switch (message.kind) {
    case "too-short":
      return line("Type at least 2 characters");
    case "too-long":
      return line(
        `Search with a short phrase: ${message.length} characters is over the ${message.max}-character limit`
      );
    case "searching":
      return line("Searching…");
    case "none":
      return line(`No results for "${message.words}"`);
    case "more":
      return line(`Showing the best ${message.shown} of ${message.total} matches`);
    case "failed":
      return (
        <div className="shrink-0 p-3">
          <Alert size="compact" variant="danger">
            <AlertTitle>Search failed.</AlertTitle>
            <AlertAction>
              <Button
                loading={message.retrying}
                onClick={message.retry}
                size="xs"
                variant="outline"
              >
                Retry
              </Button>
            </AlertAction>
          </Alert>
        </div>
      );
    case "projects-failed":
      return (
        <div className="shrink-0 p-3">
          <ReadFailure fault={message} noun="projects" />
        </div>
      );
  }
}

/** The keys that drive the palette, at its foot, only where a pointer can hover: a touch reader
 *  has none of them. */
function KeyHints(): ReactNode {
  return (
    <div
      className={cn(
        CAPTION_MUTED,
        "hidden shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-t border-border px-3 py-2 pointer-fine:flex"
      )}
      data-testid="search-keyboard-hints"
    >
      <span className="inline-flex items-center gap-1">
        <Kbd>↑</Kbd>
        <Kbd>↓</Kbd>
        to move
      </span>
      <span className="inline-flex items-center gap-1">
        <Kbd>Enter</Kbd>
        to open
      </span>
      <span className="inline-flex items-center gap-1">
        <Kbd>Esc</Kbd>
        to close
      </span>
    </div>
  );
}
