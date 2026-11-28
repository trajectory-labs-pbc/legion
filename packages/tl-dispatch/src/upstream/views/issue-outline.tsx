// Upstream's outline issue page, for tests to wait on the chunk the issue page loads for it.
import { IssueOutlinePage as UpstreamIssueOutlinePage } from "@upstream-dispatch/features/issue-page/IssueOutlinePage";

import { upstreamView } from "@/upstream/mark";

export const IssueOutlinePage = upstreamView(UpstreamIssueOutlinePage);
