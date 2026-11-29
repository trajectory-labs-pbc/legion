import { GrantsSection as UpstreamGrantsSection } from "@upstream-dispatch/features/credentials/GrantsSection";
import { SignInsSection as UpstreamSignInsSection } from "@upstream-dispatch/features/credentials/SignInsSection";
import { DeliverySettingsForm as UpstreamDeliverySettingsForm } from "@upstream-dispatch/features/delivery/DeliverySettingsForm";
import { AgentTokensSection as UpstreamAgentTokensSection } from "@upstream-dispatch/features/settings/AgentTokensSection";
import { ArchitectureSourcesSection as UpstreamArchitectureSourcesSection } from "@upstream-dispatch/features/settings/ArchitectureSourcesSection";
import { LegionDaemonsSection as UpstreamLegionDaemonsSection } from "@upstream-dispatch/features/settings/LegionDaemonsSection";
import { ProjectsSection as UpstreamProjectsSection } from "@upstream-dispatch/features/settings/ProjectsSection";

import { upstreamView } from "@/upstream/mark";

// The sections of Settings the fork has not rebuilt yet.
export const AgentTokensSection = upstreamView(UpstreamAgentTokensSection);
export const ArchitectureSourcesSection = upstreamView(UpstreamArchitectureSourcesSection);
export const DeliverySettingsForm = upstreamView(UpstreamDeliverySettingsForm);
export const GrantsSection = upstreamView(UpstreamGrantsSection);
export const LegionDaemonsSection = upstreamView(UpstreamLegionDaemonsSection);
export const ProjectsSection = upstreamView(UpstreamProjectsSection);
export const SignInsSection = upstreamView(UpstreamSignInsSection);
