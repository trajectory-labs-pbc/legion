import { useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import type { Artifact, IssueRoute } from "@/data/issue/issue";
import {
  buildIssuePath,
  buildReferencePath,
  documentRoute,
  firstHighlightTerm,
  itemFromSearch,
  parseIssuePath,
} from "@/upstream/routes";
import type { IssuePartName } from "./issue-parts";

/** The issue page's views, in their order. */
export const ISSUE_VIEWS = ["overview", "progress", "discussion", "files"] as const;
export type IssueView = (typeof ISSUE_VIEWS)[number];

/** A part of a view that an address opens at. */
export type IssueSection =
  | "sub-issues"
  | "spec"
  | "decisions"
  | "plan"
  | "checks"
  | "history"
  | "people";

/** What an address of an issue opens: a view, and the part of it to land on. */
export interface IssuePlace {
  readonly view: IssueView;
  readonly section?: IssueSection;
}

/** The page keeps upstream's addresses, so a link opens in either page and no old one breaks.
 *  Each one opens the view that holds what its tab showed. */
const PLACES = {
  activity: { section: "history", view: "discussion" },
  artifacts: { view: "files" },
  ask: { view: "discussion" },
  children: { section: "sub-issues", view: "overview" },
  collaborators: { section: "people", view: "overview" },
  comment: { view: "discussion" },
  conversation: { view: "discussion" },
  dashboard: { view: "overview" },
  decisions: { section: "decisions", view: "overview" },
  handoff: { view: "discussion" },
  issue: { view: "overview" },
  message: { view: "discussion" },
  plan: { section: "plan", view: "progress" },
  spec: { section: "spec", view: "overview" },
  steps: { view: "progress" },
  verification: { section: "checks", view: "progress" },
} as const satisfies Record<Exclude<IssueRoute["kind"], "artifact" | "threads">, IssuePlace>;

/** What `route` opens. The spec's own document address opens the spec, as upstream's does. */
export function issuePlace(route: IssueRoute, opensSpec: boolean): IssuePlace {
  if (route.kind === "artifact") return opensSpec ? PLACES.spec : PLACES.artifacts;
  return route.kind === "threads" ? PLACES.conversation : PLACES[route.kind];
}

/** The address that opens each view from its tab. */
const VIEW_KINDS = {
  discussion: "conversation",
  files: "artifacts",
  overview: "issue",
  progress: "steps",
} as const satisfies Record<IssueView, IssueRoute["kind"]>;

export const issueViewHref = (key: string, view: IssueView): string =>
  buildIssuePath({ key, kind: VIEW_KINDS[view] });

/** The conversation, or every event of the issue. */
export const issueDiscussionHref = (key: string, history: boolean): string =>
  buildIssuePath({ key, kind: history ? "activity" : "conversation" });

/** Opens the part of the issue that one of upstream's tabs held, at that tab's address. */
export function useOpenIssuePart(key: string): (kind: IssuePartName) => void {
  const navigate = useNavigate();
  return (kind) => navigate(buildIssuePath({ key, kind }));
}

/** The issue the address names; undefined where it names none. */
export function useIssueRoute(): IssueRoute | undefined {
  const { pathname, search } = useLocation();
  return useMemo(() => parseIssuePath(pathname, search), [pathname, search]);
}

/** An arrival at an address, named anew each time, so an address followed again lands again. One
 *  that names an item in a document (`onItem`) lands on the item, which upstream's editor does. */
export function useArrival(): { readonly arrival: string; readonly onItem: boolean } {
  const { hash, key, search } = useLocation();
  return { arrival: key, onItem: hash !== "" || itemFromSearch(search) !== undefined };
}

/** How the address opens a document: the item beside it and the word to mark, in the
 *  form upstream's document view takes them. */
export function useDocumentItem() {
  const { search } = useLocation();
  return useMemo(() => {
    const query = new URLSearchParams(search);
    const item = itemFromSearch(search);
    return {
      askId: item?.kind === "ask" ? item.id : undefined,
      commentId: item?.kind === "comment" ? item.id : undefined,
      highlightTerm: firstHighlightTerm(query.get("q") ?? ""),
    };
  }, [search]);
}

/** Opens a version of a document, or its current one for null. */
export function useOpenVersion(): (artifact: Artifact, version: number | null) => void {
  const navigate = useNavigate();
  return (artifact, version) =>
    navigate(buildReferencePath(documentRoute(artifact, version ?? undefined)));
}
