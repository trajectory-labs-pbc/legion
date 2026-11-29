import { AgentTokensSection as UpstreamAgentTokensSection } from "@upstream-dispatch/features/settings/AgentTokensSection";
import { ProjectsSection as UpstreamProjectsSection } from "@upstream-dispatch/features/settings/ProjectsSection";

import { upstreamView } from "@/upstream/mark";

// The sections of Settings the fork has not rebuilt yet.
export const AgentTokensSection = upstreamView(UpstreamAgentTokensSection);
export const ProjectsSection = upstreamView(UpstreamProjectsSection);
