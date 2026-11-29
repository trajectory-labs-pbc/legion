import { LoadingState } from "@legion/ui/blocks/loading-state";
import { SettingsFoot, SettingsRow } from "@legion/ui/blocks/settings-section";
import { Button } from "@legion/ui/components/button";
import { Input } from "@legion/ui/components/input";
import { Skeleton } from "@legion/ui/components/skeleton";
import { Text } from "@legion/ui/components/text";
import { Textarea } from "@legion/ui/components/textarea";
import { type FormEvent, type ReactNode, useId, useState } from "react";
import {
  type DeliverySettings,
  ownerRepoPattern,
  saveFailureNote,
  useDeliverySettings,
  useSaveDeliverySettings,
} from "@/data/delivery-settings";
import { ReadFailure, readFailureOf } from "@/data/read-failure";
import { useSkeletonDue } from "@/loading/page-skeleton";
import { FailedWriteAlert } from "@/parts/failed-write";

/** The characters that separate the entries of a list field, as a character class's body: line
 *  breaks, and commas or spaces too, since neither a GitHub login nor an `owner/repo` holds one. */
const SEPARATOR_CHARACTERS = String.raw`\s,`;
const LIST_SEPARATOR = new RegExp(`[${SEPARATOR_CHARACTERS}]+`);
const LIST_ENTRY_CHARACTER = new RegExp(`[^${SEPARATOR_CHARACTERS}]`);

/** The entries a list field's text holds. */
const listEntries = (text: string) => text.split(LIST_SEPARATOR).filter(Boolean);

/** A job-name list's entries: one per line, each trimmed, since a job name holds spaces. */
const lineEntries = (text: string) =>
  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

/** A required field's text as the draft keeps it: whitespace alone is empty, so the browser's
 *  `required` refuses it before the server's 400 would. */
const textOrEmpty = (text: string) => (text.trim() === "" ? "" : text);

/** A required list's text as the draft keeps it: separators alone are empty. */
const listOrEmpty = (text: string) => (LIST_ENTRY_CHARACTER.test(text) ? text : "");

/** An optional field's text as the request sends it: trimmed, or `null` when it holds nothing. */
const textOrNull = (text: string) => (text.trim() === "" ? null : text.trim());

/** The fields as typed: the lists are the boxes' text, split only when saved. */
interface Draft {
  deploy_repo: string;
  deploy_workflow_path: string;
  production_job_names: string;
  production_apply_step_name: string;
  staging_e2e_job_name: string;
  staging_apply_job_name: string;
  pr_checks_rollup_job_name: string;
  pr_checks_workflow_path: string;
  population_authors: string;
  excluded_repos: string;
}

/** The three optional job names the Pipeline page follows, in the order the form lists them. */
const PIPELINE_JOB_FIELDS = [
  {
    key: "staging_e2e_job_name",
    label: "Staging end-to-end job",
    placeholder: "The staging end-to-end job, as a deploy run lists it (optional)",
  },
  {
    key: "staging_apply_job_name",
    label: "Staging deploy job",
    placeholder: "The staging deploy job (optional)",
  },
  {
    key: "pr_checks_rollup_job_name",
    label: "PR checks roll-up job",
    placeholder: "The PR-checks roll-up job the failing-jobs table leaves out (optional)",
  },
] as const;

const MONO = "font-mono";

function draftOf(record: DeliverySettings | null): Draft {
  return {
    deploy_repo: record?.deploy_repo ?? "",
    deploy_workflow_path: record?.deploy_workflow_path ?? "",
    excluded_repos: record?.excluded_repos?.join("\n") ?? "",
    population_authors: record?.population_authors?.join("\n") ?? "",
    pr_checks_workflow_path: record?.pr_checks_workflow_path ?? "",
    production_job_names: record?.production_job_names?.join("\n") ?? "",
    production_apply_step_name: record?.production_apply_step_name ?? "",
    pr_checks_rollup_job_name: record?.pr_checks_rollup_job_name ?? "",
    staging_apply_job_name: record?.staging_apply_job_name ?? "",
    staging_e2e_job_name: record?.staging_e2e_job_name ?? "",
  };
}

/** The form's rows while the record is read, after the one wait (ES4). */
function FormSkeleton(): ReactNode {
  if (!useSkeletonDue()) return null;
  return (
    <LoadingState label="Loading delivery settings">
      <div aria-hidden="true" className="flex flex-col gap-4">
        {[0, 1, 2, 3].map((row) => (
          <div className="flex items-center gap-4" key={row}>
            <Skeleton className="h-3 flex-1" />
            <Skeleton className="h-8 w-1/2" />
          </div>
        ))}
      </div>
    </LoadingState>
  );
}

/**
 * The delivery timeline's settings as a form, one row a setting: the deploy repository and its
 * workflows, the production jobs and apply step, the three job names the Pipeline page follows,
 * and the population's authors and excluded repositories. The fields start from the stored
 * record, or empty with placeholders. Save replaces the whole record; the server first checks
 * that the GitHub App can read the deploy repository, and a refusal shows under the form.
 * `initial` is the record when the caller already knows it, and the form then reads nothing: the
 * Delivery page passes `null`, since its timeline's refusal already says none is stored.
 */
export function DeliverySettingsForm({
  initial,
}: {
  initial?: DeliverySettings | null;
}): ReactNode {
  return initial === undefined ? (
    <StoredDeliverySettingsForm />
  ) : (
    <DeliveryFields key={initial?.updated_at ?? "unset"} record={initial} />
  );
}

/** The form on the stored record, which it reads. */
function StoredDeliverySettingsForm(): ReactNode {
  const settings = useDeliverySettings();
  if (settings.data === undefined) {
    const fault = readFailureOf(settings);
    return fault === undefined ? (
      <FormSkeleton />
    ) : (
      <ReadFailure fault={fault} noun="the delivery settings" />
    );
  }
  // Keyed by the record's write time, so a save (anyone's) starts the fields over from it.
  return <DeliveryFields key={settings.data?.updated_at ?? "unset"} record={settings.data} />;
}

function DeliveryFields({ record }: { record: DeliverySettings | null }): ReactNode {
  const id = useId();
  const save = useSaveDeliverySettings();
  const [draft, setDraft] = useState(() => draftOf(record));
  const set = (key: keyof Draft, value: string) => setDraft({ ...draft, [key]: value });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.send({
      deploy_repo: draft.deploy_repo,
      deploy_workflow_path: draft.deploy_workflow_path.trim(),
      excluded_repos: listEntries(draft.excluded_repos),
      population_authors: listEntries(draft.population_authors),
      pr_checks_workflow_path: draft.pr_checks_workflow_path.trim(),
      production_job_names: lineEntries(draft.production_job_names),
      production_apply_step_name: textOrNull(draft.production_apply_step_name),
      pr_checks_rollup_job_name: textOrNull(draft.pr_checks_rollup_job_name),
      staging_apply_job_name: textOrNull(draft.staging_apply_job_name),
      staging_e2e_job_name: textOrNull(draft.staging_e2e_job_name),
    });
  };
  const pipelineHint = `${id}-pipeline-jobs-hint`;

  return (
    <form className="flex flex-col gap-4" onSubmit={submit}>
      <fieldset className="flex min-w-0 flex-col gap-4" disabled={save.pending}>
        <SettingsRow id={`${id}-deploy-repo`} label="Deploy repository">
          {(control) => (
            <Input
              {...control}
              className={MONO}
              onChange={(event) => set("deploy_repo", event.target.value)}
              pattern={ownerRepoPattern}
              placeholder="owner/repo"
              required
              value={draft.deploy_repo}
            />
          )}
        </SettingsRow>
        <SettingsRow id={`${id}-deploy-workflow`} label="Deploy workflow">
          {(control) => (
            <Input
              {...control}
              className={MONO}
              onChange={(event) => set("deploy_workflow_path", textOrEmpty(event.target.value))}
              placeholder=".github/workflows/<deploy>.yml"
              required
              value={draft.deploy_workflow_path}
            />
          )}
        </SettingsRow>
        <SettingsRow
          description="The jobs whose success counts as a production deploy, one per line, named as a run lists each: a reusable workflow's job reads <caller> / <job>. After a rename, keep the old name beside the new so history still counts."
          id={`${id}-production-jobs`}
          label="Production jobs"
        >
          {(control) => (
            // One setting per line rather than prose, so this box takes neither the reference
            // picker nor the renderer.
            <Textarea
              {...control}
              className={MONO}
              onChange={(event) => set("production_job_names", textOrEmpty(event.target.value))}
              placeholder="One job name per line, as a deploy run lists it"
              required
              rows={2}
              value={draft.production_job_names}
            />
          )}
        </SettingsRow>
        <SettingsRow
          description="Named as GitHub lists the job's step. Set, a production job that succeeds without this step succeeding is not a deploy."
          id={`${id}-production-apply-step`}
          label="Production apply step"
        >
          {(control) => (
            <Input
              {...control}
              className={MONO}
              onChange={(event) => set("production_apply_step_name", event.target.value)}
              placeholder="The step whose success means the job applied (optional)"
              value={draft.production_apply_step_name}
            />
          )}
        </SettingsRow>
        <Text id={pipelineHint} render={<p />} size="caption" tone="muted">
          Leave empty if the pipeline has no such step; the Pipeline page omits that card. With no
          roll-up job the failing-jobs table leaves nothing out.
        </Text>
        {PIPELINE_JOB_FIELDS.map(({ key, label, placeholder }) => (
          <SettingsRow id={`${id}-${key}`} key={key} label={label}>
            {(control) => (
              <Input
                {...control}
                aria-describedby={pipelineHint}
                className={MONO}
                onChange={(event) => set(key, event.target.value)}
                placeholder={placeholder}
                value={draft[key]}
              />
            )}
          </SettingsRow>
        ))}
        <SettingsRow id={`${id}-pr-checks-workflow`} label="PR checks workflow">
          {(control) => (
            <Input
              {...control}
              className={MONO}
              onChange={(event) => set("pr_checks_workflow_path", textOrEmpty(event.target.value))}
              placeholder=".github/workflows/<checks>.yml"
              required
              value={draft.pr_checks_workflow_path}
            />
          )}
        </SettingsRow>
        <SettingsRow
          description="Whose merged pull requests count, as GitHub spells each login: an App's ends in [bot]."
          id={`${id}-population-authors`}
          label="Population authors"
        >
          {(control) => (
            <Textarea
              {...control}
              className={MONO}
              onChange={(event) => set("population_authors", listOrEmpty(event.target.value))}
              placeholder="One GitHub login per line"
              required
              rows={4}
              value={draft.population_authors}
            />
          )}
        </SettingsRow>
        <SettingsRow
          description="Repositories whose merged pull requests never count, as GitHub spells each owner/repo, capitals included."
          id={`${id}-excluded-repos`}
          label="Excluded repositories"
        >
          {(control) => (
            <Textarea
              {...control}
              className={MONO}
              onChange={(event) => set("excluded_repos", event.target.value)}
              placeholder="One owner/repo per line"
              rows={4}
              value={draft.excluded_repos}
            />
          )}
        </SettingsRow>
      </fieldset>
      <SettingsFoot>
        <Button loading={save.pending} type="submit" variant="outline">
          Save delivery settings
        </Button>
      </SettingsFoot>
      {save.error === undefined ? null : (
        <FailedWriteAlert failure={{ note: saveFailureNote(save.error) }} />
      )}
    </form>
  );
}
