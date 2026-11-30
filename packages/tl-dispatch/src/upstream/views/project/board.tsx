import { IssueBoard as UpstreamIssueBoard } from "@upstream-dispatch/features/project/IssueBoard";
import { IssueFilters as UpstreamIssueFilters } from "@upstream-dispatch/features/project/IssueFilters";

import { upstreamView } from "@/upstream/mark";

export const IssueBoard = upstreamView(UpstreamIssueBoard);
export const IssueFilters = upstreamView(UpstreamIssueFilters);
