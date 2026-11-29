// Upstream's features/delivery/DeliverySettingsForm.test.tsx, against the rebuilt form. Changed
// from upstream: each field is a settings row whose description is its hint, and a failed save is
// an alert under the Save button.
import { afterEach, expect, jest, spyOn, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type { DeliverySettings } from "@/data/delivery-settings";
import { ApiError, api, NetworkError } from "@/upstream/api";
import { stoppedWriteNote } from "@/upstream/writes";
import {
  realClock,
  seedDeliveryReads,
  stopTheLateWrite,
  userOnFakeClock,
} from "../../../tests/upstream";
import { DeliverySettingsForm } from "./delivery-form";

const record: DeliverySettings = {
  deploy_repo: "acme/widgets",
  deploy_workflow_path: ".github/workflows/deploy.yml",
  excluded_repos: ["acme/dojo", "acme/widgets-smoke"],
  last_error: null,
  last_event_at: null,
  last_reconcile_at: null,
  population_authors: ["octocat", "octocat-agent[bot]"],
  pr_checks_rollup_job_name: null,
  pr_checks_workflow_path: ".github/workflows/pr-checks.yml",
  production_job_names: ["widgets-release / widgets-release", "release / release"],
  production_apply_step_name: null,
  staging_apply_job_name: null,
  staging_e2e_job_name: null,
  updated_at: "2026-10-07T12:00:00Z",
  updated_by: { id: "alice@example.com", kind: "user" },
};

afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});

function renderForm(): QueryClient {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <DeliverySettingsForm />
    </QueryClientProvider>
  );
  return queryClient;
}

const field = (label: string) =>
  screen.getByLabelText(label) as HTMLInputElement | HTMLTextAreaElement;
const saveButton = () => screen.getByRole("button", { name: "Save delivery settings" });
/** The form's one alert with words in it; each row keeps an empty one for its own error. */
const failure = () => screen.getAllByRole("alert").find((alert) => alert.textContent !== "");

/** Fills the empty field `label` with `value`, pasted in one edit. */
async function fill(user: UserEvent, label: string, value: string): Promise<void> {
  await user.click(field(label));
  await user.paste(value);
}

/** Replaces what the field `label` holds with `value`. */
async function replace(user: UserEvent, label: string, value: string): Promise<void> {
  await user.clear(field(label));
  await user.click(field(label));
  await user.paste(value);
}

test("the form starts from the stored record, one list entry per line", async () => {
  spyOn(api, "getDeliverySettings").mockResolvedValue(record);
  renderForm();
  expect(await screen.findByDisplayValue("acme/widgets")).toBeDefined();
  expect(field("Deploy workflow").value).toBe(".github/workflows/deploy.yml");
  expect(field("Production jobs").value).toBe(
    "widgets-release / widgets-release\nrelease / release"
  );
  expect(field("PR checks workflow").value).toBe(".github/workflows/pr-checks.yml");
  expect(field("Population authors").value).toBe("octocat\noctocat-agent[bot]");
  expect(field("Excluded repositories").value).toBe("acme/dojo\nacme/widgets-smoke");
});

test("with no record the fields are empty, their placeholders say what each holds, and each hint describes its field", async () => {
  spyOn(api, "getDeliverySettings").mockResolvedValue(null);
  renderForm();
  await screen.findByRole("button", { name: "Save delivery settings" });
  const placeholders = [
    ["Deploy repository", "owner/repo"],
    ["Deploy workflow", ".github/workflows/<deploy>.yml"],
    ["Production jobs", "One job name per line, as a deploy run lists it"],
    ["PR checks workflow", ".github/workflows/<checks>.yml"],
    ["Population authors", "One GitHub login per line"],
    ["Excluded repositories", "One owner/repo per line"],
  ] as const;
  for (const [label, placeholder] of placeholders) {
    expect(field(label).value).toBe("");
    expect(field(label).placeholder).toBe(placeholder);
  }
  expect(field("Population authors")).toHaveAccessibleDescription(
    "Whose merged pull requests count, as GitHub spells each login: an App's ends in [bot]."
  );
  expect(field("Staging deploy job")).toHaveAccessibleDescription(
    "Leave empty if the pipeline has no such step; the Pipeline page omits that card. With no roll-up job the failing-jobs table leaves nothing out."
  );
});

test("Save sends the fields trimmed and each list split into its entries, and refreshes the reads that are not live", async () => {
  const user = userEvent.setup();
  spyOn(api, "getDeliverySettings").mockResolvedValue(null);
  const put = spyOn(api, "putDeliverySettings").mockResolvedValue(record);
  const queryClient = renderForm();
  const reads = seedDeliveryReads(queryClient);
  const invalidate = spyOn(queryClient, "invalidateQueries");
  await screen.findByRole("button", { name: "Save delivery settings" });

  await fill(user, "Deploy repository", "acme/widgets");
  await fill(user, "Deploy workflow", ".github/workflows/deploy.yml ");
  await fill(user, "Production jobs", " widgets-release / widgets-release \n\nrelease / release\n");
  await fill(user, "PR checks workflow", ".github/workflows/pr-checks.yml");
  await fill(user, "Population authors", " octocat\n\noctocat-agent[bot],  hubot \n");
  await fill(user, "Excluded repositories", "acme/dojo\r\n acme/widgets-smoke\n");
  await user.click(saveButton());

  await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
  expect(put.mock.calls[0]?.[0]).toEqual({
    deploy_repo: "acme/widgets",
    deploy_workflow_path: ".github/workflows/deploy.yml",
    excluded_repos: ["acme/dojo", "acme/widgets-smoke"],
    population_authors: ["octocat", "octocat-agent[bot]", "hubot"],
    pr_checks_rollup_job_name: null,
    pr_checks_workflow_path: ".github/workflows/pr-checks.yml",
    production_job_names: ["widgets-release / widgets-release", "release / release"],
    production_apply_step_name: null,
    staging_apply_job_name: null,
    staging_e2e_job_name: null,
  });
  await waitFor(() =>
    expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
      ["delivery-settings"],
      ["delivery"],
    ])
  );
  expect(queryClient.getQueryState(reads.run)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(reads.live)?.isInvalidated).toBe(false);
});

test("the three optional pipeline job names round-trip, and an emptied one saves null", async () => {
  const user = userEvent.setup();
  const stored: DeliverySettings = {
    ...record,
    pr_checks_rollup_job_name: "checks-complete",
    staging_apply_job_name: "staging-release / apply",
    staging_e2e_job_name: "staging-e2e / run",
  };
  spyOn(api, "getDeliverySettings").mockResolvedValue(stored);
  const put = spyOn(api, "putDeliverySettings").mockResolvedValue(stored);
  renderForm();
  await screen.findByDisplayValue("acme/widgets");
  expect(field("Staging end-to-end job").value).toBe("staging-e2e / run");
  expect(field("Staging deploy job").value).toBe("staging-release / apply");
  expect(field("PR checks roll-up job").value).toBe("checks-complete");
  expect(field("Staging end-to-end job").placeholder).toBe(
    "The staging end-to-end job, as a deploy run lists it (optional)"
  );
  expect(field("Staging end-to-end job").required).toBe(false);

  await replace(user, "Staging deploy job", " staging-release / go ");
  await replace(user, "PR checks roll-up job", "   ");
  await user.click(saveButton());
  await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
  expect(put.mock.calls[0]?.[0]).toMatchObject({
    pr_checks_rollup_job_name: null,
    staging_apply_job_name: "staging-release / go",
    staging_e2e_job_name: "staging-e2e / run",
  });
});

test("the production apply step round-trips trimmed and an empty value saves null", async () => {
  const user = userEvent.setup();
  const stored: DeliverySettings = {
    ...record,
    production_apply_step_name: "Run ./.github/actions/apply",
  };
  spyOn(api, "getDeliverySettings").mockResolvedValue(stored);
  const put = spyOn(api, "putDeliverySettings").mockResolvedValue(stored);
  renderForm();
  await screen.findByDisplayValue("acme/widgets");
  await replace(user, "Production apply step", " Run ./.github/actions/apply ");
  await user.click(saveButton());
  await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
  expect(put.mock.calls[0]?.[0]).toMatchObject({
    production_apply_step_name: "Run ./.github/actions/apply",
  });

  await replace(user, "Production apply step", "   ");
  await user.click(saveButton());
  await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  expect(put.mock.calls[1]?.[0]).toMatchObject({ production_apply_step_name: null });
});

test("a required field holding only whitespace is empty, so Save is refused before any request", async () => {
  const user = userEvent.setup();
  spyOn(api, "getDeliverySettings").mockResolvedValue(null);
  const put = spyOn(api, "putDeliverySettings").mockResolvedValue(record);
  const filled: [string, string][] = [
    ["Deploy repository", "acme/widgets"],
    ["Deploy workflow", ".github/workflows/deploy.yml"],
    ["Production jobs", "widgets-release"],
    ["PR checks workflow", ".github/workflows/pr-checks.yml"],
    ["Population authors", "octocat"],
  ];
  const blank: [string, string][] = [
    ["Deploy workflow", "   "],
    ["Production jobs", " \n\t \n"],
    ["PR checks workflow", " "],
    ["Population authors", " \n,\n  , "],
  ];
  renderForm();
  await screen.findByRole("button", { name: "Save delivery settings" });
  for (const [label, value] of filled) await fill(user, label, value);

  for (const [label, whitespace] of blank) {
    await replace(user, label, whitespace);
    expect(field(label).value).toBe("");
    await user.click(saveButton());
    expect(put).not.toHaveBeenCalled();
    await replace(user, label, filled.find(([name]) => name === label)?.[1] ?? "");
  }
  // With every field holding text again the same button saves.
  await user.click(saveButton());
  await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
});

test("a refused save shows the server's message as it wrote it, and the draft stays", async () => {
  const user = userEvent.setup();
  const message =
    "the GitHub App is not installed on acme/widgets: its token cannot read acme/widgets";
  spyOn(api, "getDeliverySettings").mockResolvedValue(record);
  spyOn(api, "putDeliverySettings").mockRejectedValue(
    new ApiError(409, { code: "DELIVERY_SETTINGS_ACCESS", error: message })
  );
  renderForm();
  await screen.findByDisplayValue("acme/widgets");
  await replace(user, "Deploy repository", "acme/elsewhere");
  await user.click(saveButton());
  await waitFor(() => expect(failure()?.textContent).toBe(message));
  expect(field("Deploy repository").value).toBe("acme/elsewhere");
});

test("a save the reader stopped says it may have been made, not that it failed", async () => {
  jest.useFakeTimers();
  const user = userOnFakeClock();
  spyOn(api, "getDeliverySettings").mockResolvedValue(record);
  spyOn(api, "putDeliverySettings").mockRejectedValue(
    new NetworkError("/api/v1/settings/delivery", new TypeError("Failed to fetch"))
  );
  const queryClient = renderForm();
  try {
    await screen.findByDisplayValue("acme/widgets");
    await user.click(saveButton());
    await stopTheLateWrite(queryClient);
    expect(failure()?.textContent).toBe(
      stoppedWriteNote("the delivery settings", "saved", {
        anew: "Save delivery settings sends what the form holds now.",
      })
    );
  } finally {
    realClock();
    queryClient.clear();
  }
});
