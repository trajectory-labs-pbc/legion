import { IssuesTable as UpstreamIssuesTable } from "@upstream-dispatch/features/project/IssuesTable";

import { upstreamView } from "@/upstream/mark";

export const IssuesTable = upstreamView(UpstreamIssuesTable);
