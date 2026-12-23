import { holderOf, type IssueHolder, issueStatuses, statusGroupOf } from "@/data/issues/fields";
import type { IssueChild, IssueDetails } from "@/upstream/contract";
import { isPullRequestLink } from "@/upstream/logic/issue";
import { compareTimestamps } from "@/upstream/logic/timestamps";

/** A pull request a sub-issue links to. */
export interface PullRequest {
  readonly url: string;
  /** Its number, as GitHub writes it: `#431`. */
  readonly name: string;
}

/** A sub-issue as its row shows it. */
export interface SubIssue {
  readonly key: string;
  readonly title: string;
  readonly status: string;
  readonly activeAt: Date;
  readonly holder: IssueHolder | undefined;
  /** The issues it waits on, less the finished ones among its siblings. The server names one outside
   *  them by its key alone, so that one stays listed though it may be done. */
  readonly waitsOn: readonly string[];
  readonly pullRequests: readonly PullRequest[];
  /** Its own sub-issues, done of all; none when it has none. */
  readonly below: { readonly done: number; readonly total: number } | undefined;
}

export interface SubIssues {
  /** What is left, the work nearest its end first. */
  readonly open: readonly SubIssue[];
  /** Newest first. */
  readonly done: readonly SubIssue[];
  /** How many of `open` someone works on now. */
  readonly active: number;
}

const DONE = "done";
const RANK = new Map<string, number>(issueStatuses.map((status, index) => [status, index]));

type Links = IssueDetails["external_links"];
type Link = NonNullable<Links>[number];

/** The number of the pull request `link` opens, or undefined for any other link. */
const pullRequestNumber = (link: Link): string | undefined =>
  isPullRequestLink(link) ? /\/pull\/(\d+)\/?$/.exec(link.url)?.[1] : undefined;

/** The pull requests among an issue's links. */
export const pullRequestsOf = (links: Links | undefined): readonly PullRequest[] =>
  (links ?? []).flatMap((link) => {
    const number = pullRequestNumber(link);
    return number === undefined ? [] : [{ name: `#${number}`, url: link.url }];
  });

/** An issue's other links: a document, a run, the GitHub issue it came from. */
export const otherLinksOf = (links: Links | undefined): readonly Link[] =>
  (links ?? []).filter((link) => pullRequestNumber(link) === undefined);

/** The server counts a sub-issue in its own tree, so a leaf answers one of one: taken out here. */
function belowOf(child: IssueChild): SubIssue["below"] {
  const total = child.subtree_total - 1;
  if (total <= 0) return undefined;
  return { done: child.subtree_done - (child.status === DONE ? 1 : 0), total };
}

const subIssue = (child: IssueChild, isDone: (key: string) => boolean): SubIssue => ({
  activeAt: new Date(child.active_at),
  below: belowOf(child),
  holder:
    child.status === DONE ? undefined : holderOf({ assignee: null, claim: child.claim ?? null }),
  key: child.key,
  pullRequests: pullRequestsOf(child.external_links),
  status: child.status,
  title: child.title,
  waitsOn: child.status === DONE ? [] : (child.needs ?? []).filter((key) => !isDone(key)),
});

const newestFirst = (a: IssueChild, b: IssueChild) => compareTimestamps(b.active_at, a.active_at);
/** By how far along its status is; a status this app does not know comes last. */
const furthestFirst = (a: IssueChild, b: IssueChild) =>
  (RANK.get(b.status) ?? -1) - (RANK.get(a.status) ?? -1) || newestFirst(a, b);

/** An issue's sub-issues in the order a reader asks for them: what is left, then what is done. */
export function subIssuesOf(children: readonly IssueChild[] | null | undefined): SubIssues {
  const all = children ?? [];
  const finished = new Set(all.filter((child) => child.status === DONE).map((child) => child.key));
  const isDone = (key: string) => finished.has(key);
  const row = (child: IssueChild) => subIssue(child, isDone);
  const open = all.filter((child) => child.status !== DONE);
  return {
    active: open.filter((child) => statusGroupOf(child.status)?.key === "in-flight").length,
    done: all
      .filter((child) => child.status === DONE)
      .sort(newestFirst)
      .map(row),
    open: open.sort(furthestFirst).map(row),
  };
}
