// Upstream's tests of Settings' Architecture sources, against the rebuilt section. Changed from
// upstream: the project is picked from a listbox rather than the browser's select, the form empties
// once a save lands, and a form with no project picked sends nothing.
import { expect, jest, spyOn, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type { ArchitectureSource, Project } from "@/data/architecture-sources";
import { ApiError, api, NetworkError } from "@/upstream/api";
import { SendStoppedError, stoppedWriteNote } from "@/upstream/writes";
import {
  keyedAttempt,
  realClock,
  stopTheLateWrite,
  userOnFakeClock,
} from "../../../tests/upstream";
import { ArchitectureSourcesSection } from "./architecture";

const architectureSource: ArchitectureSource = {
  branch: "main",
  components: 0,
  created_at: "2026-09-10T00:00:00Z",
  created_by: { id: "alice", kind: "user" },
  enabled: true,
  last_commit: null,
  last_error: null,
  last_sync_at: null,
  project: "CORE",
  repo: "legion/arch",
};

const core: Project = {
  created_at: "2026-09-01T00:00:00Z",
  gated_steps: [],
  key: "CORE",
  name: "Core",
  open_asks: 0,
  proven_sessions: false,
};

type Section = ReturnType<typeof within>;

/** Picks `CORE` in the section's project listbox. */
async function pickCore(user: UserEvent, section: Section) {
  await user.click(await section.findByRole("combobox", { name: "Source project" }));
  await user.click(await screen.findByRole("option", { name: "CORE · Core" }));
  await waitFor(() =>
    expect(section.getByRole("combobox", { name: "Source project" })).toHaveTextContent(
      "CORE · Core"
    )
  );
}

/** The section's one alert, the only kind it draws. */
const alertNote = (section: Section) =>
  section.getByRole("alert").querySelector('[data-slot="alert-title"]')?.textContent;

/** The architecture source routes' server state as the Settings page reaches it: one row per
 *  project and repository, listed in the order they were added; a save of a repository the
 *  project already has changes its branch and resets its bookkeeping, as the server does. */
function sourceServer(initial: ArchitectureSource[]) {
  let rows = initial.map((row) => ({ ...row }));
  const same = (row: ArchitectureSource, project: string, repo: string) =>
    row.project === project && row.repo === repo;
  return {
    list: async (): Promise<ArchitectureSource[]> => rows.map((row) => ({ ...row })),
    put: async (
      project: string,
      repo: string,
      input: { branch: string }
    ): Promise<ArchitectureSource> => {
      const saved: ArchitectureSource = {
        ...architectureSource,
        branch: input.branch,
        components: rows.find((row) => same(row, project, repo))?.components ?? 0,
        project,
        repo,
      };
      rows = rows.some((row) => same(row, project, repo))
        ? rows.map((row) => (same(row, project, repo) ? saved : row))
        : [...rows, saved];
      return { ...saved };
    },
    remove: async (project: string, repo: string): Promise<void> => {
      rows = rows.filter((row) => !same(row, project, repo));
    },
    sync: async (project: string, repo: string): Promise<ArchitectureSource> => {
      const row = rows.find((candidate) => same(candidate, project, repo));
      if (row === undefined) {
        throw new ApiError(404, { code: "SOURCE_NOT_FOUND" });
      }
      return { ...row };
    },
  };
}

/** The section over the sources `list` answers, its save, removal and refresh answered by `put`,
 *  `remove` and `sync`. Answers the section once it has drawn. */
async function sourcesOf(
  list: () => Promise<ArchitectureSource[]>,
  put: typeof api.putArchitectureSource,
  remove: typeof api.deleteArchitectureSource,
  sync: typeof api.syncArchitectureSource = async () => {
    throw new ApiError(404, { code: "SOURCE_NOT_FOUND" });
  }
) {
  const mocks = {
    list: spyOn(api, "listArchitectureSources").mockImplementation(list),
    projects: spyOn(api, "listProjects").mockResolvedValue([core]),
    put: spyOn(api, "putArchitectureSource").mockImplementation(put),
    remove: spyOn(api, "deleteArchitectureSource").mockImplementation(remove),
    sync: spyOn(api, "syncArchitectureSource").mockImplementation(sync),
  };
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <ArchitectureSourcesSection />
    </QueryClientProvider>
  );
  const section = within(await screen.findByRole("region", { name: "Architecture sources" }));
  return {
    mocks,
    queryClient,
    restore: () => {
      cleanup();
      queryClient.clear();
      for (const mock of Object.values(mocks)) mock.mockRestore();
    },
    section,
  };
}

test("a human adds an architecture source and the verified row appears", async () => {
  const user = userEvent.setup();
  const server = sourceServer([]);
  const page = await sourcesOf(server.list, server.put, server.remove);
  try {
    const { section } = page;
    expect(await section.findByText("No architecture sources yet.")).toBeDefined();

    await pickCore(user, section);
    await user.click(section.getByLabelText("Source repository"));
    await user.paste("legion/arch");
    await user.click(section.getByRole("button", { name: "Add source" }));
    await waitFor(() =>
      expect(page.mocks.put).toHaveBeenLastCalledWith(
        "CORE",
        "legion/arch",
        { branch: "main" },
        keyedAttempt
      )
    );
    await waitFor(() => expect(section.getByRole("cell", { name: "legion/arch" })).toBeDefined());
    expect(section.getByRole("cell", { name: "Access verified" })).toBeDefined();
    // The save landed, so the form is empty for the next source.
    expect(section.getByLabelText("Source repository")).toHaveValue("");
    expect(section.getByRole("combobox", { name: "Source project" })).toHaveTextContent(
      "Choose a project"
    );
  } finally {
    page.restore();
  }
});

test("a form with no project picked sends nothing", async () => {
  const user = userEvent.setup();
  const server = sourceServer([]);
  const page = await sourcesOf(server.list, server.put, server.remove);
  try {
    const { section } = page;
    await section.findByText("No architecture sources yet.");
    await user.click(section.getByLabelText("Source repository"));
    await user.paste("legion/arch");
    await user.click(section.getByRole("button", { name: "Add source" }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(page.mocks.put).not.toHaveBeenCalled();
  } finally {
    page.restore();
  }
});

test("a failed architecture source access check shows the server's reason inline", async () => {
  const user = userEvent.setup();
  const server = sourceServer([]);
  const page = await sourcesOf(
    server.list,
    async () => {
      throw new ApiError(409, {
        code: "SOURCE_ACCESS",
        error: "the GitHub App is not installed on legion/arch",
      });
    },
    server.remove
  );
  try {
    const { section } = page;
    await pickCore(user, section);
    await user.click(section.getByLabelText("Source repository"));
    await user.paste("legion/arch");
    await user.click(section.getByRole("button", { name: "Add source" }));

    await waitFor(() =>
      expect(section.getByRole("alert")).toHaveTextContent(
        "the GitHub App is not installed on legion/arch"
      )
    );
    // A refused save keeps what the reader typed.
    expect(section.getByLabelText("Source repository")).toHaveValue("legion/arch");
  } finally {
    page.restore();
  }
});

test("each architecture source of a project is its own row, refreshed and deleted on its own", async () => {
  const user = userEvent.setup();
  const server = sourceServer([
    {
      ...architectureSource,
      components: 36,
      last_commit: "3be61df5aa001122334455667788990011223344",
      last_sync_at: "2026-09-10T00:00:00Z",
    },
    {
      ...architectureSource,
      components: 1,
      last_commit: "9f1e2d3c4b5a69788796a5b4c3d2e1f0a9b8c7d6",
      last_error: 'component id "dispatch" is already a component of CORE from legion/arch',
      last_sync_at: "2026-09-10T00:00:00Z",
      repo: "acme/infra",
    },
  ]);
  const page = await sourcesOf(server.list, server.put, server.remove, server.sync);
  try {
    const { section } = page;
    await section.findByRole("cell", { name: "legion/arch" });
    const rowOf = (repo: string) => section.getByRole("cell", { name: repo }).closest("tr");
    expect(section.getAllByRole("cell", { name: "CORE" })).toHaveLength(2);
    // Each row shows its own import: the healthy one its commit and component count, the
    // failed one its error and the commit and count it still supplies.
    expect(rowOf("legion/arch")?.textContent).toContain("Synced 3be61df5aa00 · 36 components");
    const failed = rowOf("acme/infra")?.textContent;
    expect(failed).toContain('component id "dispatch" is already a component of CORE');
    expect(failed).toContain("Previous model stays up at 9f1e2d3c4b5a · 1 component");
    expect(failed).not.toContain("1 components");

    await user.click(
      section.getByRole("button", { name: "Refresh architecture source acme/infra for CORE" })
    );
    await waitFor(() =>
      expect(page.mocks.sync).toHaveBeenCalledWith("CORE", "acme/infra", keyedAttempt)
    );
    expect(page.mocks.sync).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(
        section.getByRole("button", { name: "Delete architecture source legion/arch for CORE" })
      ).not.toHaveAttribute("disabled")
    );

    await user.click(
      section.getByRole("button", { name: "Delete architecture source legion/arch for CORE" })
    );
    await waitFor(() =>
      expect(section.queryByRole("cell", { name: "legion/arch" })).not.toBeInTheDocument()
    );
    expect(page.mocks.remove).toHaveBeenCalledTimes(1);
    expect(page.mocks.remove).toHaveBeenCalledWith("CORE", "legion/arch", keyedAttempt);
    expect(section.getByRole("cell", { name: "acme/infra" })).toBeDefined();

    // Saving a repository the project already has changes that source's branch: still one row.
    await pickCore(user, section);
    await user.click(section.getByLabelText("Source repository"));
    await user.paste("acme/infra");
    await user.clear(section.getByLabelText("Branch"));
    await user.click(section.getByLabelText("Branch"));
    await user.paste("release");
    await user.click(section.getByRole("button", { name: "Add source" }));
    await waitFor(() => expect(section.getByRole("cell", { name: "release" })).toBeDefined());
    expect(page.mocks.put).toHaveBeenCalledWith(
      "CORE",
      "acme/infra",
      { branch: "release" },
      keyedAttempt
    );
    expect(section.getAllByRole("cell", { name: "acme/infra" })).toHaveLength(1);
    expect(section.queryByRole("cell", { name: "main" })).not.toBeInTheDocument();
  } finally {
    page.restore();
  }
});

test("a refresh under way names itself on its own row and holds every Refresh", async () => {
  const user = userEvent.setup();
  const server = sourceServer([architectureSource, { ...architectureSource, repo: "acme/infra" }]);
  let answer: (() => void) | undefined;
  const page = await sourcesOf(server.list, server.put, server.remove, (project, repo) => {
    const { promise, resolve } = Promise.withResolvers<void>();
    answer = resolve;
    return promise.then(() => server.sync(project, repo));
  });
  try {
    const { section } = page;
    const refreshOf = (repo: string) =>
      section.getByRole("button", { name: `Refresh architecture source ${repo} for CORE` });
    await section.findByRole("cell", { name: "acme/infra" });
    await user.click(refreshOf("acme/infra"));
    await waitFor(() => expect(refreshOf("acme/infra")).toHaveTextContent("Refreshing…"));
    expect(refreshOf("legion/arch")).toHaveTextContent("Refresh");
    expect(refreshOf("legion/arch")).toHaveAttribute("disabled");
    await act(async () => answer?.());
    await waitFor(() => expect(refreshOf("acme/infra")).toHaveTextContent("Refresh"));
    expect(refreshOf("legion/arch")).not.toHaveAttribute("disabled");
  } finally {
    page.restore();
  }
});

/** A fetch that failed, which the write is tried again after: it goes late, for the reader to
 *  stop. */
const dropped = () =>
  Promise.reject(new NetworkError("/api/v1/projects/CORE", new TypeError("Failed to fetch")));

// A save or a removal the reader stopped may have been made: the section says so, and that its
// Retry sends the same change again - a `PUT` or a `DELETE` sends no key - rather than that it
// failed.
test("a source save the reader stopped says Retry sends it again, not that it failed", async () => {
  const server = sourceServer([]);
  const page = await sourcesOf(server.list, dropped, server.remove);
  try {
    await pickCore(userEvent.setup(), page.section);
    jest.useFakeTimers();
    const user = userOnFakeClock();
    await user.click(page.section.getByLabelText("Source repository"));
    await user.paste("legion/arch");
    await user.click(page.section.getByRole("button", { name: "Add source" }));
    await stopTheLateWrite(page.queryClient);
    expect(alertNote(page.section)).toBe(
      stoppedWriteNote("the architecture source", "saved", {
        method: "PUT",
        stopped: new SendStoppedError(),
      })
    );
  } finally {
    realClock();
    page.restore();
  }
});

test("a source removal the reader stopped says Retry sends it again, not that it failed", async () => {
  const server = sourceServer([architectureSource]);
  const page = await sourcesOf(server.list, server.put, dropped);
  try {
    const remove = await page.section.findByRole("button", {
      name: "Delete architecture source legion/arch for CORE",
    });
    jest.useFakeTimers();
    await userOnFakeClock().click(remove);
    await stopTheLateWrite(page.queryClient);
    expect(alertNote(page.section)).toBe(
      stoppedWriteNote("the removal of the architecture source legion/arch for CORE", "made", {
        method: "DELETE",
        stopped: new SendStoppedError(),
      })
    );
  } finally {
    realClock();
    page.restore();
  }
});

// A refresh the reader stopped may have been made: the section says so, and that its Retry asks
// again under the refresh's key - a `POST` sends one - rather than that it failed.
test("a source refresh the reader stopped says Retry asks again under its key", async () => {
  const server = sourceServer([architectureSource]);
  const page = await sourcesOf(server.list, server.put, server.remove, dropped);
  try {
    const refresh = await page.section.findByRole("button", {
      name: "Refresh architecture source legion/arch for CORE",
    });
    jest.useFakeTimers();
    await userOnFakeClock().click(refresh);
    await stopTheLateWrite(page.queryClient);
    expect(alertNote(page.section)).toBe(
      stoppedWriteNote("the refresh of the architecture source legion/arch for CORE", "made", {
        method: "POST",
        stopped: new SendStoppedError(),
      })
    );
  } finally {
    realClock();
    page.restore();
  }
});

// A `DELETE` sends no key, so one made again after a removal that landed finds no source and is
// answered `404 SOURCE_NOT_FOUND`: the removal done, which the section takes as it takes a
// `204`, reading its sources again, not as a refusal.
test("a source removal answered SOURCE_NOT_FOUND is the removal done, not a refusal", async () => {
  const server = sourceServer([architectureSource]);
  const page = await sourcesOf(server.list, server.put, async (project, repo) => {
    await server.remove(project, repo);
    throw new ApiError(404, { code: "SOURCE_NOT_FOUND", error: "no architecture source" });
  });
  try {
    await userEvent.setup().click(
      await page.section.findByRole("button", {
        name: "Delete architecture source legion/arch for CORE",
      })
    );
    await waitFor(() =>
      expect(page.section.queryByRole("cell", { name: "legion/arch" })).not.toBeInTheDocument()
    );
    expect(page.section.queryByRole("alert")).not.toBeInTheDocument();
  } finally {
    page.restore();
  }
});

// A removal's and a refresh's refusals each sit under the table, one line for every row: each
// names the source it was about, and goes once that source leaves the list - removed in another
// tab, or by another person - rather than stand under sources it was never about.
test("a refused removal or refresh names its source, and goes once that source leaves", async () => {
  const server = sourceServer([architectureSource, { ...architectureSource, repo: "acme/infra" }]);
  const page = await sourcesOf(
    server.list,
    server.put,
    async () => {
      throw new ApiError(403, { code: "FORBIDDEN", error: "not yours to remove" });
    },
    async () => {
      throw new ApiError(409, {
        code: "SOURCE_UNREADABLE",
        error: "the Dispatch GitHub App cannot read acme/infra",
      });
    }
  );
  try {
    const user = userEvent.setup();
    await user.click(
      await page.section.findByRole("button", {
        name: "Refresh architecture source acme/infra for CORE",
      })
    );
    const refreshRefusal =
      "Couldn't refresh the architecture source acme/infra for CORE — the Dispatch GitHub App cannot read acme/infra";
    expect(await page.section.findByText(refreshRefusal)).toBeDefined();
    await user.click(
      page.section.getByRole("button", { name: "Delete architecture source legion/arch for CORE" })
    );
    const deleteRefusal = "Couldn't delete the architecture source legion/arch for CORE.";
    expect(await page.section.findByText(deleteRefusal)).toBeDefined();

    await server.remove("CORE", "acme/infra");
    await act(() => page.queryClient.invalidateQueries());
    await waitFor(() =>
      expect(page.section.queryByRole("cell", { name: "acme/infra" })).not.toBeInTheDocument()
    );
    expect(page.section.queryByText(refreshRefusal)).not.toBeInTheDocument();
    expect(page.section.getByText(deleteRefusal)).toBeDefined();

    await server.remove("CORE", "legion/arch");
    await act(() => page.queryClient.invalidateQueries());
    expect(await page.section.findByText("No architecture sources yet.")).toBeDefined();
    expect(page.section.queryByRole("alert")).not.toBeInTheDocument();
  } finally {
    page.restore();
  }
});
