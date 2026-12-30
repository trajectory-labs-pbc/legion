import { useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import type { Artifact, DocumentRole, IssueRoute } from "@/data/issue/issue";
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
  | "verification"
  | "history"
  | "people";

/** What an address of an issue opens: a view, and the part of it to land on. */
export interface IssuePlace {
  readonly view: IssueView;
  readonly section?: IssueSection;
}

/** An address the page draws; it sends the threads' to the conversation. */
export type DrawnRoute = Exclude<IssueRoute, { kind: "threads" }>;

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
} as const satisfies Record<Exclude<DrawnRoute["kind"], "artifact">, IssuePlace>;

/** Where each document with a part of its own in a view is read. */
const DOCUMENT_PLACES = {
  plan: PLACES.plan,
  spec: PLACES.spec,
  verification: { section: "verification", view: "progress" },
} as const satisfies Record<DocumentRole, IssuePlace>;

/** What `route` opens. The address of a document that has a `role` opens it in the view that holds
 *  its part, so it is read in one place; any other document opens in Files. */
export function issuePlace(route: DrawnRoute, role: DocumentRole | undefined): IssuePlace {
  if (route.kind === "artifact") {
    return role === undefined ? PLACES.artifacts : DOCUMENT_PLACES[role];
  }
  return PLACES[route.kind];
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

/** An arrival at an address. */
export interface Arrival {
  /** Its name, new each time, so an address followed again lands again. */
  readonly arrival: string;
  /** The address names an item in a document, which upstream's editor lands on. */
  readonly onItem: boolean;
}

export function useArrival(): Arrival {
  const { hash, key, pathname, search } = useLocation();
  return {
    // The router names a page load and an address pushed with no key alike, so the address tells
    // them apart.
    arrival: `${key} ${pathname}${search}`,
    onItem: hash !== "" || itemFromSearch(search) !== undefined,
  };
}

/** The item an address names in the document it opens, in the form upstream's comments land on it. */
export function itemBesideDocument(search: string) {
  const item = itemFromSearch(search);
  return item == null ? undefined : { besideDocument: true, id: item.id };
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

/** The address of a document, which upstream's comments take the document they are about from. */
export const documentHref = (artifact: Artifact, version?: number): string =>
  buildReferencePath(documentRoute(artifact, version));

/** Opens a version of a document, or its current one for null. */
export function useOpenVersion(): (artifact: Artifact, version: number | null) => void {
  const navigate = useNavigate();
  return (artifact, version) => navigate(documentHref(artifact, version ?? undefined));
}
