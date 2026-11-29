// The search palette's logic: upstream's `PaletteDialog` and `useBarScope`, copied without their
// view (copies.json pins both files), so the fork draws the rows with its own parts.
import { useQuery } from "@tanstack/react-query";
import { type KeyboardEvent, type ReactNode, useState } from "react";

import type { Project, SearchOperator, SearchResult } from "@/upstream/contract";
import {
  type BarScopeLevel,
  barTargets,
  buildIssuePath,
  buildProjectPath,
  documentRouteOf,
  groupResults,
  issueOfPage,
  NEW_ISSUE_GROUP_ID,
  type OfferRow,
  optionId,
  type RecentItem,
  readRecents,
  readSelectedIssues,
  routeProjectOf,
  SEARCH_QUERY_MAX,
  SEND_TO_AGENT_GROUP_ID,
  type SearchBarFilters,
  scopeAtCursor,
  scopeOfPage,
  scopeOfProject,
  searchOperators,
  searchRequest,
  stepActive,
  useNewIssueOffer,
  useProjectArtifact,
  useSendToAgentOffer,
  useTieredSearch,
} from "@/upstream/logic/search";
import { projectsQuery } from "@/upstream/queries";

import { useSession } from "./session";

export type { OfferRow, RecentItem, SearchBarFilters, SearchResult };

const emptyResults: SearchResult[] = [];
const emptyProjects: Project[] = [];

/** A command the palette lists, as the key engine gives it. */
export interface PaletteActionItem {
  readonly id: string;
  readonly keys: readonly string[];
  readonly label: string;
  readonly run: () => void;
  readonly scope: string;
}

export interface ActionRow {
  readonly action: PaletteActionItem;
  readonly id: string;
  readonly kind: "action";
}

export interface ProjectRow {
  readonly id: string;
  readonly kind: "project";
  readonly project: Project;
}

export interface ResultRow {
  readonly id: string;
  readonly kind: "result";
  readonly result: SearchResult;
}

/** An item the person opened lately, listed while the box is empty. */
export interface RecentRow {
  readonly id: string;
  readonly item: RecentItem;
  readonly kind: "recent";
}

/** A row outside the hits: a recent item, an action, a project or an offer's one row. */
export type CommandRow = ActionRow | OfferRow | ProjectRow | RecentRow;

/** One selectable row: the arrows, Enter and `aria-activedescendant` see only these. */
export type PaletteRow = CommandRow | ResultRow;

/** A labelled run of command rows; a section with no row is not drawn. */
export interface CommandSection {
  readonly id: string;
  readonly label: string;
  readonly rows: readonly CommandRow[];
}

/** The hits of one issue or one document, under a heading that names it; an issue whose own text
 *  matched is that hit's row instead (`leads`). */
export interface HitGroup {
  /** The heading's id, which names the group. */
  readonly id: string;
  readonly key: string | undefined;
  readonly name: string | undefined;
  /** The issue's status; a document's group has none. */
  readonly status: string | undefined;
  /** A done issue's hits are dimmed. */
  readonly muted: boolean;
  /** The first row is the issue's own hit, so it is the issue's row and no heading names it. */
  readonly leads: boolean;
  readonly rows: readonly ResultRow[];
}

/** What the palette says under its list, at most one at a time. */
export type PaletteMessage =
  | { readonly kind: "too-short" }
  | { readonly kind: "too-long"; readonly length: number; readonly max: number }
  | { readonly kind: "searching" }
  | { readonly kind: "failed"; readonly retry: () => void; readonly retrying: boolean }
  | { readonly kind: "none"; readonly words: string }
  | { readonly kind: "more"; readonly shown: number; readonly total: number }
  | { readonly kind: "projects-failed"; readonly retry: () => void; readonly retrying: boolean };

/** What the palette acts on (the scope chip), and which of its two keys can move it now. */
export interface PaletteScope {
  readonly text: string | undefined;
  /** `Tab` narrows it to the block the writing cursor was in. */
  readonly canNarrow: boolean;
  /** `Backspace`, on an empty box, widens it to the project. */
  readonly canWiden: boolean;
}

export interface SearchPaletteModel {
  readonly query: string;
  readonly setQuery: (query: string) => void;
  readonly scope: PaletteScope;
  readonly filters: SearchBarFilters;
  readonly setFilters: (filters: SearchBarFilters) => void;
  readonly projects: readonly Project[];
  /** The operator forms the answer read in the query. */
  readonly operators: readonly SearchOperator[];
  /** Meaning search did not run, so a hit in other words may be missing. */
  readonly degraded: boolean;
  /** Recent, Actions and Projects, above the hits. */
  readonly head: readonly CommandSection[];
  readonly hits: readonly HitGroup[];
  /** More actions and the two offers, below the hits. */
  readonly foot: readonly CommandSection[];
  readonly rows: readonly PaletteRow[];
  readonly activeId: string | undefined;
  /** What the offers say about a press: upstream's own lines. */
  readonly said: readonly ReactNode[];
  readonly message: PaletteMessage | undefined;
  readonly select: (row: PaletteRow) => void;
  /** The box's keys: the scope's, the arrows and Enter. */
  readonly onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
}

interface PaletteAddress {
  readonly pathname: string;
  readonly search: string;
}

/**
 * What the palette acts on, as one open holds it: the page seeds it, `Tab` narrows it to the
 * block the writing cursor was in and `Backspace` widens it to the project. Every value the page
 * gives is read on the first render, before the dialog takes the focus.
 */
function useBarScope(query: string, address: PaletteAddress) {
  const [pageProject] = useState(() => routeProjectOf(address.pathname));
  const [blockScope] = useState(scopeAtCursor);
  const [projectScope] = useState(() => scopeOfProject(address.pathname));
  const [scopeLevel, setScopeLevel] = useState<BarScopeLevel>("page");
  const [selectedIssues] = useState(readSelectedIssues);
  const [documentRoute] = useState(() => documentRouteOf(address.pathname, address.search));
  const [pageIssue] = useState(() => issueOfPage(address.pathname, address.search));
  const documentName = useProjectArtifact(documentRoute).data?.name;
  const pageScope = scopeOfPage(address.pathname, address.search, documentName, selectedIssues);
  const scope =
    scopeLevel === "block" ? blockScope : scopeLevel === "project" ? projectScope : pageScope;
  const canNarrow = blockScope !== undefined && scopeLevel !== "block";
  const canWiden = projectScope !== undefined && scopeLevel !== "project" && scope !== projectScope;
  return {
    handleKey: (event: KeyboardEvent<HTMLInputElement>): boolean => {
      if (event.key === "Tab" && !event.shiftKey && canNarrow) {
        setScopeLevel("block");
        return true;
      }
      if (event.key === "Backspace" && query === "" && canWiden) {
        setScopeLevel("project");
        return true;
      }
      return false;
    },
    scope: { text: scope, canNarrow, canWiden },
    targets: barTargets(scopeLevel, { block: blockScope, issue: pageIssue, project: pageProject }),
  };
}

/** The palette's state for one open: mount it per open, so each starts on its first row. */
export function useSearchPalette({
  actions,
  address,
  navigate,
  onAction,
  onClose,
}: {
  /** The commands to list, read on the open's first render, while the focus is still on the page. */
  actions: readonly PaletteActionItem[];
  address: PaletteAddress;
  navigate: (href: string) => void;
  /** Runs a command once the palette has closed and given the focus back. */
  onAction: (run: () => void) => void;
  onClose: () => void;
}): SearchPaletteModel {
  const [query, setQueryText] = useState("");
  // The highlighted row by id, beside the query whose hits were listed when it was decided.
  const [active, setActive] = useState<{ readonly hits: string; readonly id: string | null }>({
    hits: "",
    id: null,
  });
  const [filters, setFilters] = useState<SearchBarFilters>({});
  const bar = useBarScope(query, address);
  const session = useSession();
  const [recents] = useState(() =>
    readRecents(session.state === "ready" ? session.data.login : undefined)
  );
  const searchText = query.trim();
  const needle = searchText.toLowerCase();
  const tooShort = searchText.length < 2;
  const tooLong = searchText.length > SEARCH_QUERY_MAX;
  const queryEnabled = !tooShort && !tooLong;
  const {
    asked,
    search,
    waiting: waitingForQuery,
  } = useTieredSearch({
    enabled: queryEnabled,
    request: searchRequest(filters, bar.targets.project),
    words: searchText,
  });
  const projects = useQuery(projectsQuery());
  const results = search.data?.results ?? emptyResults;
  // An action whose label the query starts heads the list; one that holds it further in is
  // listed below the hits and never highlighted for the reader.
  const actionRows = actions
    .filter((action) => action.label.toLowerCase().includes(needle))
    .map((action) => ({
      leads: action.label.toLowerCase().startsWith(needle),
      row: {
        action,
        id: `search-option-action-${action.scope}-${action.id}`,
        kind: "action",
      } satisfies ActionRow,
    }));
  const projectRows: ProjectRow[] =
    needle === ""
      ? []
      : (projects.data ?? emptyProjects)
          .filter((project) => `${project.key} ${project.name}`.toLowerCase().includes(needle))
          .map((project) => ({
            id: `search-option-project-${project.key}`,
            kind: "project",
            project,
          }));
  const recentRows: RecentRow[] =
    searchText === ""
      ? recents.map((item) => ({ id: `search-option-recent-${item.path}`, item, kind: "recent" }))
      : [];
  // A query still in flight shows no hits; the message says which of the states it is in.
  const showHits = queryEnabled && !waitingForQuery && search.data !== undefined;
  const hits: HitGroup[] = showHits
    ? groupResults(results).map(({ owner, results: ownerResults }) => {
        const header =
          owner.kind === "issue"
            ? { id: `issue:${owner.key}`, key: owner.key, name: owner.title, status: owner.status }
            : {
                id: `document:${owner.artifact_id}`,
                key: owner.project,
                name: owner.name,
                status: undefined,
              };
        // The issue's own hit leads its group, so the issue is one row with its hits under it.
        const own =
          owner.kind === "issue" ? ownerResults.find((r) => r.kind === "issue") : undefined;
        const ordered =
          own === undefined ? ownerResults : [own, ...ownerResults.filter((r) => r !== own)];
        return {
          id: `search-group-${header.id}`,
          key: header.key,
          leads: own !== undefined,
          muted: header.status === "done",
          name: header.name,
          rows: ordered.map(
            (result): ResultRow => ({ id: optionId(result), kind: "result", result })
          ),
          status: header.status,
        };
      })
    : [];
  const newIssue = useNewIssueOffer({
    offered: showHits && results.length === 0,
    onOpen: (key) => {
      navigate(buildIssuePath({ key, kind: "issue" }));
      onClose();
    },
    project: bar.targets.project,
    words: searchText,
  });
  const sendToAgent = useSendToAgentOffer({
    block: bar.targets.block,
    issue: bar.targets.issue,
    words: searchText,
  });
  const offerRows = (row: OfferRow | undefined): readonly CommandRow[] =>
    row === undefined ? [] : [row];
  const head: readonly CommandSection[] = [
    { id: "search-group-recent", label: "Recent", rows: recentRows },
    {
      id: "search-group-actions",
      label: "Actions",
      rows: actionRows.filter((option) => option.leads).map((option) => option.row),
    },
    { id: "search-group-projects", label: "Projects", rows: projectRows },
  ];
  // The foot, which the highlight never starts on and the arrows reach last: a More action is a
  // coincidence of words, and each offer writes.
  const foot: readonly CommandSection[] = [
    {
      id: "search-group-more-actions",
      label: "More actions",
      rows: actionRows.filter((option) => !option.leads).map((option) => option.row),
    },
    { id: SEND_TO_AGENT_GROUP_ID, label: "This issue's agent", rows: offerRows(sendToAgent?.row) },
    { id: NEW_ISSUE_GROUP_ID, label: "New issue", rows: offerRows(newIssue?.row) },
  ];
  const footRows = foot.reduce((count, section) => count + section.rows.length, 0);
  const rows: PaletteRow[] = [
    ...head.flatMap((section) => section.rows),
    ...hits.flatMap((group) => group.rows),
    ...foot.flatMap((section) => section.rows),
  ];
  // The first hits of a query take the head (never a foot row); a re-rank leaves the highlight
  // on its row, and one that drops that row leaves no row highlighted.
  const listedQuery = showHits ? asked : "";
  const chosen = rows.findIndex((row) => row.id === active.id);
  const reranked = listedQuery !== "" && listedQuery === active.hits;
  const activeIndex = chosen === -1 && !reranked && rows.length > footRows ? 0 : chosen;
  const activeRow = rows[activeIndex];
  const shownId = activeRow?.id ?? null;
  if (shownId !== active.id || listedQuery !== active.hits) {
    setActive({ hits: listedQuery, id: shownId });
  }

  const select = (row: PaletteRow) => {
    if (row.kind === "offer") {
      row.select();
      return;
    }
    if (row.kind === "action") {
      onAction(row.action.run);
    } else {
      navigate(
        row.kind === "project"
          ? buildProjectPath({ kind: "project", project: row.project.key })
          : row.kind === "recent"
            ? row.item.path
            : row.result.href
      );
    }
    onClose();
  };
  // While the search is out, its hits can still arrive above the More actions, so the arrows
  // walk only the rows above them.
  const searchOut = waitingForQuery || (queryEnabled && search.isFetching);
  const firstMore = rows.length - footRows;
  const walkable = searchOut && activeIndex < firstMore ? firstMore : rows.length;
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (bar.handleKey(event)) {
      event.preventDefault();
    } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && walkable > 0) {
      event.preventDefault();
      const delta = event.key === "ArrowDown" ? 1 : -1;
      const next =
        activeIndex === -1
          ? delta === 1
            ? 0
            : walkable - 1
          : stepActive(activeIndex, delta, walkable);
      setActive({ hits: listedQuery, id: rows[next]?.id ?? null });
    } else if (event.key === "Enter" && activeRow !== undefined) {
      event.preventDefault();
      select(activeRow);
    }
  };

  const message: PaletteMessage | undefined = tooShort
    ? { kind: "too-short" }
    : tooLong
      ? { kind: "too-long", length: searchText.length, max: SEARCH_QUERY_MAX }
      : waitingForQuery || search.isPending
        ? { kind: "searching" }
        : search.isError && search.data === undefined
          ? { kind: "failed", retry: () => void search.refetch(), retrying: search.isFetching }
          : results.length === 0
            ? { kind: "none", words: searchText }
            : search.data?.total !== undefined && search.data.total > results.length
              ? { kind: "more", shown: results.length, total: search.data.total }
              : projects.isError && needle !== ""
                ? {
                    kind: "projects-failed",
                    retry: () => void projects.refetch(),
                    retrying: projects.isFetching,
                  }
                : undefined;

  return {
    activeId: activeRow?.id,
    degraded: search.data?.degraded !== undefined,
    filters,
    foot,
    head,
    hits,
    message,
    onKeyDown,
    operators: searchOperators(search.data?.query?.operators),
    projects: projects.data ?? emptyProjects,
    query,
    rows,
    said: [sendToAgent?.said, newIssue?.said],
    scope: bar.scope,
    select,
    setFilters,
    setQuery: (next) => {
      setQueryText(next);
      // A new query is a new list: the first hits to answer it take the head.
      setActive({ hits: "", id: null });
    },
  };
}
