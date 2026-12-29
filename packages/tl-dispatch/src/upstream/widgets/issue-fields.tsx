// Upstream's editors and readings of an issue's fields that the properties panel draws.
import { ApprovalChip as UpstreamApprovalChip } from "@upstream-dispatch/features/doc/ApprovalChip";
import { CollaboratorsTab as UpstreamCollaborators } from "@upstream-dispatch/features/issue/CollaboratorsTab";
import { GitHubLink as UpstreamGitHubLink } from "@upstream-dispatch/features/issue/GitHubLink";
import { IssueComponentsLine as UpstreamIssueComponentsLine } from "@upstream-dispatch/features/issue/IssueComponentsLine";
import {
  IssueParentDetails as UpstreamIssueParentDetails,
  IssueRouteDetails as UpstreamIssueRouteDetails,
} from "@upstream-dispatch/features/issue/IssueHeaderForms";
import { IssueStatusNotes as UpstreamIssueStatusNotes } from "@upstream-dispatch/features/issue/parent-status/IssueStatusNotes";
import { RepoControl as UpstreamRepoControl } from "@upstream-dispatch/features/issue/RepoControl";
import { UnreachableRouteMarker as UpstreamUnreachableRouteMarker } from "@upstream-dispatch/features/issue/RouteReach";
import { IssuePriorityLine as UpstreamIssuePriorityLine } from "@upstream-dispatch/features/priorities/IssuePriorityLine";
import { AgentName as UpstreamAgentName } from "@upstream-dispatch/features/refs/AgentName";

import { upstreamView } from "@/upstream/mark";

export const AgentName = upstreamView(UpstreamAgentName);
export const ApprovalChip = upstreamView(UpstreamApprovalChip);
export const Collaborators = upstreamView(UpstreamCollaborators);
export const ExternalLink = upstreamView(UpstreamGitHubLink);
export const IssueComponentsLine = upstreamView(UpstreamIssueComponentsLine);
export const IssueParentDetails = upstreamView(UpstreamIssueParentDetails);
export const IssuePriorityLine = upstreamView(UpstreamIssuePriorityLine);
export const IssueRouteDetails = upstreamView(UpstreamIssueRouteDetails);
export const IssueStatusNotes = upstreamView(UpstreamIssueStatusNotes);
export const RepoControl = upstreamView(UpstreamRepoControl);
export const UnreachableRouteMarker = upstreamView(UpstreamUnreachableRouteMarker);
