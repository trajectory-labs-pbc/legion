import type { IssueDetails, IssueRoute } from "@/data/issue/issue";
import type { IssuePlace } from "@/navigation/issue-address";

/** What each view takes: the issue, and what the address opens. */
export interface IssueViewProps {
  readonly issue: IssueDetails;
  readonly route: IssueRoute;
  readonly place: IssuePlace;
  readonly shown: boolean;
}
