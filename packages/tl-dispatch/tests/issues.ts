import type { IssueSummary } from "@/upstream/contract";

/** A whole issue row as the issue list answers it, with `fields` over the defaults. */
export function issueRow(fields: Partial<IssueSummary> & Pick<IssueSummary, "key">): IssueSummary {
  return {
    advances: [],
    advances_revision: 0,
    route: null,
    repo: null,
    resolved_repo: null,
    route_status: null,
    route_holder: null,
    route_status_reason: null,
    labels: [],
    last_seq: 0,
    open_asks: 0,
    progress: { tasks: null, children: null },
    parent: null,
    blocked_by: [],
    primary_artifact_id: "artifact-1",
    assignee: null,
    claim: null,
    components: { mode: "inherit", ids: [], unknown: [], reason: null, inherited_from: null },
    status: "todo",
    priority: null,
    priority_from: null,
    resolved_priority: null,
    rank: "U",
    title: `Title of ${fields.key}`,
    updated_at: "2026-12-02T11:00:00Z",
    closed_at: null,
    created_by: null,
    created_at: "2026-12-01T00:00:00Z",
    ...fields,
  };
}

/** A closed issue row, closed when it was last updated. */
export function closedRow(
  fields: Partial<IssueSummary> & Pick<IssueSummary, "key" | "updated_at">
): IssueSummary {
  return issueRow({ status: "done", closed_at: fields.updated_at, ...fields });
}
