// Upstream's tests of Settings' Projects, against the rebuilt section. Changed from upstream: a
// default assignee is picked from a listbox rather than the browser's select, and a lost create's
// note is the section's own status line.
import { afterEach, expect, jest, spyOn, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type { Project } from "@/data/projects-settings";
import { ApiError, api, DispatchQueryClient, NetworkError } from "@/upstream/api";
import type { ProjectDefaultAssignee, ProjectDefaultRepository } from "@/upstream/contract";
import { projectDefaultAssigneesQuery } from "@/upstream/queries";
import { SendStoppedError, stoppedWriteNote } from "@/upstream/writes";
import {
  keyedAttempt,
  realClock,
  settle,
  stopTheLateWrite,
  tick,
  userOnFakeClock,
} from "../../../tests/upstream";
import { ProjectsSection } from "./projects";

const core: Project = {
  created_at: "2026-09-01T00:00:00Z",
  key: "CORE",
  name: "Core",
  open_asks: 0,
  gated_steps: [],
  proven_sessions: false,
};

/** Every spy and client a test made, put back when it ends. */
const restores: (() => void)[] = [];

afterEach(() => {
  cleanup();
  for (const restore of restores.splice(0).reverse()) restore();
});

function spy<T extends { mockRestore(): void }>(made: T): T {
  restores.push(() => made.mockRestore());
  return made;
}

/** The section in `queryClient`, signed in as alice. */
function renderSection(
  queryClient: QueryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
) {
  queryClient.setQueryData(["whoami"], { event_head: "0", kind: "user", login: "alice" });
  restores.push(() => queryClient.clear());
  render(
    <QueryClientProvider client={queryClient}>
      <ProjectsSection />
    </QueryClientProvider>
  );
  return queryClient;
}

const assigneeOf = (project: string) =>
  screen.findByRole("combobox", { name: `Default assignee of ${project}` });

/** Opens the picker of `project`'s default assignee and picks `login`. */
async function pickAssignee(user: UserEvent, project: string, login: string) {
  await user.click(await assigneeOf(project));
  await user.click(await screen.findByRole("option", { name: login }));
}

/** The section's one alert's sentence, without its Retry button's name. */
const alertNote = () =>
  screen.getByRole("alert").querySelector('[data-slot="alert-title"]')?.textContent;

// Dispatch made the project and lost its answer: the form lets go of the key and name and says
// what was made, the lists are read again, and a second press, with nothing in the form, creates
// nothing.
test("a create answered KEY_COMMITTED clears the form, says the project was made, and a second press sends nothing", async () => {
  const user = userEvent.setup();
  const listProjects = spy(spyOn(api, "listProjects").mockResolvedValue([core]));
  const listDefaults = spy(spyOn(api, "listProjectDefaultAssignees").mockResolvedValue([]));
  const lostCreate = Promise.withResolvers<never>();
  const createProject = spy(spyOn(api, "createProject").mockReturnValue(lostCreate.promise));
  renderSection();

  await screen.findByRole("cell", { name: "CORE" });
  const key = screen.getByLabelText<HTMLInputElement>("Key");
  await user.click(key);
  await user.paste("qa");
  await user.click(screen.getByLabelText("Name"));
  await user.paste("Quality");
  await user.click(screen.getByRole("button", { name: "New project" }));
  expect(createProject).toHaveBeenCalledWith(
    { default_assignee: "alice", key: "QA", name: "Quality" },
    keyedAttempt
  );
  await act(async () => {
    lostCreate.reject(new ApiError(409, { code: "KEY_COMMITTED", error: "already made" }));
  });

  expect(
    await screen.findByText(
      "Project QA was made, but Dispatch lost its answer, so it may take a moment to appear."
    )
  ).toBeDefined();
  expect(key.value).toBe("");
  expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  await waitFor(() => expect(listProjects.mock.calls.length).toBeGreaterThan(1));
  // The project list carries no default: the new project's is read from the defaults read.
  await waitFor(() => expect(listDefaults.mock.calls.length).toBeGreaterThan(1));

  // The form submitted with no control pressed: user-event has no form for submit.
  fireEvent.submit(key.closest("form") as HTMLFormElement);
  await act(() => settle());
  expect(createProject).toHaveBeenCalledTimes(1);
});

/** The project routes' server state: `list` answers what the default repository writes have
 *  left, and `put` stores the name in lower case, as the server does. */
interface ProjectServer {
  list: () => Promise<Project[]>;
  put: (project: string, input: { repo: string | null }) => Promise<ProjectDefaultRepository>;
}

function projectServer(initial: Project[]): ProjectServer {
  let rows = initial.map((row) => ({ ...row }));
  return {
    list: async () => rows.map((row) => ({ ...row })),
    put: async (project, { repo }) => {
      const stored = repo === null ? null : repo.toLowerCase();
      rows = rows.map((row) => {
        if (row.key !== project) {
          return row;
        }
        const { default_repo: _previous, ...rest } = row;
        return stored === null ? rest : { ...rest, default_repo: stored };
      });
      return { project, repo: stored };
    },
  };
}

/** The section over `server`'s projects, with no default assignee read for any of them. */
function renderOver(server: ProjectServer) {
  const listProjects = spy(spyOn(api, "listProjects").mockImplementation(server.list));
  spy(spyOn(api, "listProjectDefaultAssignees").mockResolvedValue([]));
  renderSection();
  return { listProjects };
}

/** CORE with a default repository, and OPS with none. */
const withDefault: Project[] = [
  { ...core, default_repo: "acme/widgets" },
  { ...core, key: "OPS", name: "Operations" },
];

const repositoryBox = (project: string): Promise<HTMLInputElement> =>
  screen.findByRole<HTMLInputElement>("textbox", { name: `Default repository of ${project}` });

test("the default repository cell reads the project's default, and None for a project with none", async () => {
  renderOver(projectServer(withDefault));
  expect(await screen.findByRole("columnheader", { name: "Default repository" })).toBeDefined();
  const coreBox = await repositoryBox("CORE");
  expect(coreBox.value).toBe("acme/widgets");
  expect(
    screen.getByRole("button", { name: "Clear the default repository of CORE" })
  ).toBeDefined();
  const opsBox = await repositoryBox("OPS");
  expect(opsBox.value).toBe("");
  expect(opsBox.placeholder).toBe("None");
  expect(
    screen.queryByRole("button", { name: "Clear the default repository of OPS" })
  ).not.toBeInTheDocument();
});

test("Save sends the typed owner/name to the project's default repository, and the cell reads what the server stored", async () => {
  const user = userEvent.setup();
  const server = projectServer(withDefault);
  const put = spy(spyOn(api, "putProjectDefaultRepository").mockImplementation(server.put));
  const { listProjects } = renderOver(server);

  const opsBox = await repositoryBox("OPS");
  await user.click(opsBox);
  await user.paste("Acme/Gadgets");
  const reads = listProjects.mock.calls.length;
  await user.click(screen.getByRole("button", { name: "Save the default repository of OPS" }));
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith("OPS", { repo: "Acme/Gadgets" }, keyedAttempt)
  );
  await waitFor(() => expect(opsBox.value).toBe("acme/gadgets"));
  await waitFor(() => expect(listProjects.mock.calls.length).toBeGreaterThan(reads));
  expect(
    await screen.findByRole("button", { name: "Clear the default repository of OPS" })
  ).toBeDefined();
  expect(put).toHaveBeenCalledTimes(1);
});

test("Clear sends null, and the cell reads None", async () => {
  const user = userEvent.setup();
  const server = projectServer(withDefault);
  const put = spy(spyOn(api, "putProjectDefaultRepository").mockImplementation(server.put));
  const { listProjects } = renderOver(server);

  const coreBox = await repositoryBox("CORE");
  await waitFor(() => expect(coreBox.value).toBe("acme/widgets"));
  const reads = listProjects.mock.calls.length;
  await user.click(screen.getByRole("button", { name: "Clear the default repository of CORE" }));
  await waitFor(() => expect(put).toHaveBeenCalledWith("CORE", { repo: null }, keyedAttempt));
  await waitFor(() => expect(coreBox.value).toBe(""));
  expect(coreBox.placeholder).toBe("None");
  await waitFor(() => expect(listProjects.mock.calls.length).toBeGreaterThan(reads));
  expect(
    screen.queryByRole("button", { name: "Clear the default repository of CORE" })
  ).not.toBeInTheDocument();
});

// A typo belongs at the box, not in a 400 a round trip later.
test("a default repository that is not owner/name is refused at the box and sends nothing", async () => {
  const user = userEvent.setup();
  const put = spy(spyOn(api, "putProjectDefaultRepository"));
  renderOver(projectServer(withDefault));

  const opsBox = await repositoryBox("OPS");
  for (const typed of ["acme gadgets", "acme", "acme/gadgets/extra"]) {
    await user.clear(opsBox);
    await user.click(opsBox);
    await user.paste(typed);
    await user.click(screen.getByRole("button", { name: "Save the default repository of OPS" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Write the repository as owner/name."
    );
    expect(opsBox.value).toBe(typed);
    expect(opsBox).toHaveAttribute("aria-invalid", "true");
  }
  expect(put).not.toHaveBeenCalled();
  await user.type(opsBox, "x");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

// What the box lets through, the server decides on: its refusal shows under the cell, the box
// reads the stored default again, and Retry sends the refused value again.
test("a default repository the server refuses shows the server's reason under the cell", async () => {
  const user = userEvent.setup();
  const server = projectServer(withDefault);
  const put = spy(
    spyOn(api, "putProjectDefaultRepository")
      .mockRejectedValueOnce(
        new ApiError(400, {
          code: "INVALID_PROJECT",
          error: 'repo must be "owner/name" (got "-acme/gadgets")',
        })
      )
      .mockImplementation(server.put)
  );
  renderOver(server);

  const coreBox = await repositoryBox("CORE");
  await waitFor(() => expect(coreBox.value).toBe("acme/widgets"));
  const cell = within(coreBox.closest("td") as HTMLElement);
  await user.clear(coreBox);
  await user.click(coreBox);
  await user.paste("-acme/gadgets");
  await user.click(cell.getByRole("button", { name: "Save the default repository of CORE" }));
  await waitFor(() =>
    expect(cell.getByRole("alert")).toHaveTextContent(
      'repo must be "owner/name" (got "-acme/gadgets")'
    )
  );
  await waitFor(() => expect(coreBox.value).toBe("acme/widgets"));

  await user.click(cell.getByRole("button", { name: "Retry" }));
  await waitFor(() => expect(cell.queryByRole("alert")).not.toBeInTheDocument());
  await waitFor(() => expect(coreBox.value).toBe("-acme/gadgets"));
  expect(put.mock.calls).toEqual([
    ["CORE", { repo: "-acme/gadgets" }, keyedAttempt],
    ["CORE", { repo: "-acme/gadgets" }, keyedAttempt],
  ]);
});

// Opening Settings asks for nobody: the people list is read only once a reader reaches for a
// picker, and the new project's picker starts on the viewer.
test("the people are read only once a picker is reached, and a new project defaults to the viewer", async () => {
  const user = userEvent.setup();
  spy(spyOn(api, "listProjects").mockResolvedValue([core]));
  spy(
    spyOn(api, "listProjectDefaultAssignees").mockResolvedValue([
      { assignee: "bob", project: "CORE" },
    ])
  );
  const listUsers = spy(
    spyOn(api, "listUsers").mockResolvedValue([{ login: "alice" }, { login: "bob" }])
  );
  renderSection();

  await waitFor(async () => expect(await assigneeOf("CORE")).toHaveTextContent("bob"));
  expect(screen.getByRole("combobox", { name: "Default assignee" })).toHaveTextContent("alice");
  await act(() => settle());
  expect(listUsers).not.toHaveBeenCalled();

  await user.hover(await assigneeOf("CORE"));
  await waitFor(() => expect(listUsers).toHaveBeenCalledTimes(1));
});

// A defaults read asked while a pick's save is out can reach Dispatch before the save and still be
// out when the save's answer lands. The answer gives that read up and asks again, so it never puts
// back the person the pick replaced.
test("a defaults read asked while a pick saved does not put back the assignee the pick replaced", async () => {
  const user = userEvent.setup();
  const alice: ProjectDefaultAssignee[] = [{ assignee: "alice", project: "CORE" }];
  const bob: ProjectDefaultAssignee[] = [{ assignee: "bob", project: "CORE" }];
  const staleRead = Promise.withResolvers<ProjectDefaultAssignee[]>();
  const freshRead = Promise.withResolvers<ProjectDefaultAssignee[]>();
  const saved = Promise.withResolvers<ProjectDefaultAssignee>();
  spy(spyOn(api, "listProjects").mockResolvedValue([core]));
  const listDefaults = spy(
    spyOn(api, "listProjectDefaultAssignees")
      .mockResolvedValueOnce(alice)
      .mockReturnValueOnce(staleRead.promise)
      .mockReturnValueOnce(freshRead.promise)
      .mockResolvedValueOnce(bob)
  );
  spy(spyOn(api, "listUsers").mockResolvedValue([{ login: "alice" }, { login: "bob" }]));
  const putDefault = spy(spyOn(api, "putProjectDefaultAssignee").mockReturnValue(saved.promise));
  spy(spyOn(api, "whoAmI").mockResolvedValue({ event_head: "0", kind: "user", login: "alice" }));
  const queryClient = renderSection(
    new DispatchQueryClient({ defaultOptions: { queries: { retry: false } } })
  );

  const control = await assigneeOf("CORE");
  await waitFor(() => expect(control).toHaveTextContent("alice"));
  await pickAssignee(user, "CORE", "bob");
  await waitFor(() =>
    expect(putDefault).toHaveBeenCalledWith("CORE", { assignee: "bob" }, keyedAttempt)
  );

  await act(async () => {
    void queryClient.invalidateQueries({ queryKey: projectDefaultAssigneesQuery().queryKey });
  });
  expect(listDefaults).toHaveBeenCalledTimes(2);
  await act(async () => {
    saved.resolve({ assignee: "bob", project: "CORE" });
  });
  await waitFor(() => expect(queryClient.isMutating()).toBe(0));
  expect(control).toHaveTextContent("bob");

  await act(async () => {
    staleRead.resolve(alice);
    await settle();
  });
  expect(control).toHaveTextContent("bob");
  expect(listDefaults).toHaveBeenCalledTimes(3);

  await act(async () => {
    freshRead.resolve(bob);
  });
  await waitFor(() => expect(listDefaults).toHaveBeenCalledTimes(4));
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(control).toHaveTextContent("bob");
  expect(
    queryClient.getQueryData<ProjectDefaultAssignee[]>(projectDefaultAssigneesQuery().queryKey)
  ).toEqual(bob);
});

// A project's saves of its default assignee run one at a time in pick order, and a save whose
// turn comes with a newer pick behind it sends nothing: the server ends at the reader's last pick,
// and the picks between are never sent.
test("picks made while a save is out send only the newest once it answers", async () => {
  const user = userEvent.setup();
  spy(spyOn(api, "listProjects").mockResolvedValue([core]));
  spy(
    spyOn(api, "listProjectDefaultAssignees").mockResolvedValue([
      { assignee: "bob", project: "CORE" },
    ])
  );
  spy(
    spyOn(api, "listUsers").mockResolvedValue([
      { login: "alice" },
      { login: "carol" },
      { login: "dave" },
    ])
  );
  const first = Promise.withResolvers<ProjectDefaultAssignee>();
  const putDefault = spy(
    spyOn(api, "putProjectDefaultAssignee")
      .mockReturnValueOnce(first.promise)
      .mockImplementation(async (project, { assignee }) => ({ assignee, project }))
  );
  renderSection();

  const control = await assigneeOf("CORE");
  await waitFor(() => expect(control).toHaveTextContent("bob"));
  await pickAssignee(user, "CORE", "alice");
  await waitFor(() => expect(putDefault).toHaveBeenCalledTimes(1));
  await pickAssignee(user, "CORE", "carol");
  await pickAssignee(user, "CORE", "dave");
  expect(control).toHaveTextContent("dave");

  await act(async () => {
    first.resolve({ assignee: "alice", project: "CORE" });
  });
  await waitFor(() => expect(putDefault).toHaveBeenCalledTimes(2));
  await act(() => settle());
  expect(putDefault.mock.calls.map((call) => call[1].assignee)).toEqual(["alice", "dave"]);
});

/** The section over CORE, whose stored default is bob, with alice to pick and every save of the
 *  default assignee dropped, for the reader to stop. */
function renderDroppedSaves() {
  spy(spyOn(api, "listProjects").mockResolvedValue([core]));
  spy(
    spyOn(api, "listProjectDefaultAssignees").mockResolvedValue([
      { assignee: "bob@example.com", project: "CORE" },
    ])
  );
  spy(spyOn(api, "listUsers").mockResolvedValue([{ login: "alice@example.com" }]));
  const putDefault = spy(
    spyOn(api, "putProjectDefaultAssignee").mockRejectedValue(
      new NetworkError("/api/v1/projects/CORE/default-assignee", new TypeError("Failed to fetch"))
    )
  );
  return { putDefault, queryClient: renderSection() };
}

// A row's Retry is of the project's newest save. The reader stopped a save of alice, picked alice
// again and stopped that save too: the Retry makes the newer save again, never the older one.
test("Retry after two stopped saves of the same default assignee makes the newer save again", async () => {
  const { putDefault, queryClient } = renderDroppedSaves();
  const control = await assigneeOf("CORE");
  await waitFor(() => expect(control).toHaveTextContent("bob@example.com"));

  jest.useFakeTimers();
  try {
    const user = userOnFakeClock();
    await pickAssignee(user, "CORE", "alice@example.com");
    await stopTheLateWrite(queryClient);
    const firstPress = putDefault.mock.calls[0]?.[2]?.key;

    await pickAssignee(user, "CORE", "alice@example.com");
    await tick(0);
    const secondPress = putDefault.mock.calls.at(-1)?.[2]?.key;
    expect(secondPress).not.toBe(firstPress);
    await stopTheLateWrite(queryClient);

    const sentBeforeRetry = putDefault.mock.calls.length;
    putDefault.mockResolvedValueOnce({ assignee: "alice@example.com", project: "CORE" });
    await user.click(screen.getByRole("button", { name: "Retry" }));
    await tick(0);
    expect(putDefault).toHaveBeenCalledTimes(sentBeforeRetry + 1);
    expect(putDefault.mock.calls.at(-1)?.[2]?.key).toBe(secondPress);
  } finally {
    realClock();
  }
});

test("a new project the reader stopped says Retry makes it again, not that it failed", async () => {
  spy(spyOn(api, "listProjects").mockResolvedValue([core]));
  spy(spyOn(api, "listProjectDefaultAssignees").mockResolvedValue([]));
  spy(
    spyOn(api, "createProject").mockRejectedValue(
      new NetworkError("/api/v1/projects", new TypeError("Failed to fetch"))
    )
  );
  const queryClient = renderSection();
  await screen.findByRole("cell", { name: "CORE" });

  jest.useFakeTimers();
  try {
    const user = userOnFakeClock();
    await user.click(screen.getByLabelText("Key"));
    await user.paste("qa");
    await user.click(screen.getByLabelText("Name"));
    await user.paste("Quality");
    await user.click(screen.getByRole("button", { name: "New project" }));
    await stopTheLateWrite(queryClient);
    expect(alertNote()).toBe(
      stoppedWriteNote("the new project", "made", {
        method: "POST",
        stopped: new SendStoppedError(),
      })
    );
  } finally {
    realClock();
  }
});

// The row reads its refusal from the mutation cache, so a save the reader stopped reaches it by
// that road: the row says the save may have been made and what its Retry does.
test("a default assignee save the reader stopped says Retry makes it again, not that it failed", async () => {
  const { queryClient } = renderDroppedSaves();
  const control = await assigneeOf("CORE");
  await waitFor(() => expect(control).toHaveTextContent("bob@example.com"));

  jest.useFakeTimers();
  try {
    await pickAssignee(userOnFakeClock(), "CORE", "alice@example.com");
    await stopTheLateWrite(queryClient);
    expect(alertNote()).toBe(
      stoppedWriteNote("the default assignee", "saved", {
        method: "PUT",
        stopped: new SendStoppedError(),
      })
    );
  } finally {
    realClock();
  }
});
