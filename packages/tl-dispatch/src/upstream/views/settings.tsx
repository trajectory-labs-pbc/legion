import { ProjectsSection as UpstreamProjectsSection } from "@upstream-dispatch/features/settings/ProjectsSection";

import { upstreamView } from "@/upstream/mark";

// The sections of Settings the fork has not rebuilt yet.
export const ProjectsSection = upstreamView(UpstreamProjectsSection);
