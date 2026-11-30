import { SettingsRow, SettingsSection } from "@legion/ui/blocks/settings-section";
import { ScrollBody } from "@legion/ui/components/scroll-body";
import { Switch } from "@legion/ui/components/switch";
import { Text } from "@legion/ui/components/text";
import { textBoxClass } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import type { ReactNode } from "react";

import { useHasBroker } from "@/data/settings";
import { DeliverySettingsForm } from "@/parts/delivery-settings";
import { ViewHeader } from "@/parts/view-header";
import { useDocumentTitle, useIssuePageChoice } from "@/upstream/shell";
import { AgentTokensSection } from "./agent-tokens";
import { ArchitectureSourcesSection } from "./architecture";
import { GrantsSection, SignInsSection } from "./credentials";
import { LegionDaemonsSection } from "./legion";
import { ProjectsSection } from "./projects";

/** The one control that turns the new issue page on or off for the reader, in this browser. */
function IssuePagePreference(): ReactNode {
  const [choice, choose] = useIssuePageChoice();
  return (
    <SettingsSection id="issue-page-preview" title="Preview">
      <SettingsRow
        description="Shows an issue as the new page, which is not finished. Kept in this browser."
        id="issue-page-preview-control"
        label="New issue page"
      >
        {(control) => (
          <Switch
            {...control}
            checked={choice === "outline"}
            onCheckedChange={(checked) => choose(checked ? "outline" : "tabs")}
          />
        )}
      </SettingsRow>
    </SettingsSection>
  );
}

/** Settings: one column of sections, each under its heading, in upstream's order. The live grants
 *  and the sign-ins show only on a Dispatch with a secrets broker. */
export function SettingsPage(): ReactNode {
  useDocumentTitle("Settings · Dispatch");
  const hasBroker = useHasBroker();
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <ViewHeader title="Settings" />
      <ScrollBody className={cn(textBoxClass, "py-6")}>
        <Text render={<p />} tone="muted">
          Manage the projects, the agent tokens and the settings of this Dispatch.
        </Text>
        <div className="flex flex-col">
          <ProjectsSection />
          <AgentTokensSection />
          {hasBroker ? (
            <>
              <GrantsSection />
              <SignInsSection />
            </>
          ) : null}
          <ArchitectureSourcesSection />
          <SettingsSection
            description="Which repository deploys, and whose merged pull requests the Delivery page counts. Saving verifies the Dispatch GitHub App can read the deploy repository."
            id="delivery-timeline"
            title="Delivery timeline"
          >
            <DeliverySettingsForm />
          </SettingsSection>
          <IssuePagePreference />
          <LegionDaemonsSection />
        </div>
      </ScrollBody>
    </section>
  );
}
