// Upstream's tests of Settings' Legion section, against the rebuilt one. Changed from upstream: the
// project is picked from a listbox rather than the browser's select, and a failed read says
// "Could not load the Legion daemons." as every fork read failure does.
import { afterEach, expect, jest, spyOn, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { type LegionSetting, legionStateUrl } from "@/data/legion-daemons";
import type { AuthenticatedUser } from "@/data/session";
import { ApiError, api, DispatchQueryClient, NetworkError } from "@/upstream/api";
import { legionDaemonQuery } from "@/upstream/queries";
import { SendStoppedError, stoppedWriteNote } from "@/upstream/writes";
import {
  keyedAttempt,
  realClock,
  settle,
  stopTheLateWrite,
  userOnFakeClock,
} from "../../../tests/upstream";
import { LegionDaemonsSection } from "./legion";

/** Every spy a test installed, put back when it ends, so one test's identity or answers are
 *  never the next one's. */
const spies: { mockRestore(): void }[] = [];

afterEach(() => {
  cleanup();
  for (const spy of spies.splice(0)) spy.mockRestore();
});

const setting: LegionSetting = {
  created_by: { id: "alice", kind: "user" },
  project: "ACME",
  state_url: "http://127.0.0.1:9731",
  updated_at: "2026-11-03T05:04:00Z",
};

/** The three calls the section makes, over rows a test holds. */
interface LegionServer {
  get(project: string): Promise<LegionSetting | null>;
  put(project: string, stateUrl: string): Promise<LegionSetting>;
  remove(project: string): Promise<void>;
}

/** The Legion daemon routes' server state as the Settings page reaches it: at most one row per
 *  project, read one project at a time, `null` for a project that names none; a save of a project
 *  that already names a daemon moves its URL, and a removal drops the row. */
function legionServer(initial: readonly LegionSetting[]): LegionServer {
  let rows = initial.map((row) => ({ ...row }));
  return {
    get: async (project: string): Promise<LegionSetting | null> => {
      const row = rows.find((one) => one.project === project);
      return row === undefined ? null : { ...row };
    },
    put: async (project: string, stateUrl: string): Promise<LegionSetting> => {
      const saved: LegionSetting = {
        ...setting,
        project,
        state_url: stateUrl,
        updated_at: "2026-11-04T06:00:00Z",
      };
      rows = [...rows.filter((row) => row.project !== project), saved];
      return { ...saved };
    },
    remove: async (project: string): Promise<void> => {
      rows = rows.filter((row) => row.project !== project);
    },
  };
}

/** Renders the section against `server`, over a deployment of two projects, ACME and CORE.
 *  `human` is what `/auth/whoami` says: a person is offered the field and the Remove, a bearer is
 *  not. A bearer's answer names a kind the browser's own contract does not, so this writes the
 *  answer a bearer really receives. */
async function renderSection(
  server: LegionServer,
  human = true,
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
) {
  const whoAmI = spyOn(api, "whoAmI").mockResolvedValue(
    human
      ? { event_head: "0", kind: "user", login: "alice" }
      : ({ event_head: "0", kind: "agent", login: "alice" } as unknown as AuthenticatedUser)
  );
  const getLegionDaemon = spyOn(api, "getLegionDaemon").mockImplementation(server.get);
  const listProjects = spyOn(api, "listProjects").mockResolvedValue(
    ["ACME", "CORE"].map((key) => ({
      created_at: "2026-09-01T00:00:00Z",
      gated_steps: [],
      key,
      name: key,
      open_asks: 0,
      proven_sessions: false,
    }))
  );
  spies.push(whoAmI, getLegionDaemon, listProjects);
  spies.push({ mockRestore: () => queryClient.clear() });
  render(
    <QueryClientProvider client={queryClient}>
      <LegionDaemonsSection />
    </QueryClientProvider>
  );
  return within(await screen.findByRole("region", { name: "Legion" }));
}

/** Picks `ACME` in the project listbox, and types `url` as its daemon, without pressing Save. */
async function fillDaemonForm(url: string, user: UserEvent = userEvent.setup()) {
  await user.click(await screen.findByRole("combobox", { name: "Legion project" }));
  await user.click(await screen.findByRole("option", { name: "ACME · ACME" }));
  await waitFor(() =>
    expect(screen.getByRole("combobox", { name: "Legion project" })).toHaveTextContent("ACME")
  );
  await user.click(screen.getByLabelText("Legion daemon state URL"));
  await user.paste(url);
}

/** The section's one alert's sentence, without its Retry button's name. */
const alertNote = () =>
  screen.getByRole("alert").querySelector('[data-slot="alert-title"]')?.textContent;

/** Each daemon state URL the section lists, top to bottom. */
function shownUrls(): (string | null)[] {
  return Array.from(
    document.querySelectorAll("[data-legion-daemon-url]"),
    (cell) => cell.textContent
  );
}

test("every project that names a daemon is a row of its own", async () => {
  const section = await renderSection(
    legionServer([setting, { ...setting, project: "CORE", state_url: "https://daemon.example" }])
  );

  expect(await section.findByRole("cell", { name: "ACME" })).toBeDefined();
  expect(section.getByRole("cell", { name: "http://127.0.0.1:9731" })).toBeDefined();
  expect(section.getByRole("cell", { name: "https://daemon.example" })).toBeDefined();
  expect(section.queryByText("No project names a Legion daemon yet.")).toBeNull();
});

test("a deployment where no project names a daemon says so", async () => {
  const section = await renderSection(legionServer([]));

  expect(await section.findByText("No project names a Legion daemon yet.")).toBeDefined();
});

// No route lists every daemon, so one project's read can fail while the others answer: the
// section says it could not load them rather than drawing a table that leaves that project out.
test("a project whose daemon cannot be read fails the list rather than dropping out of it", async () => {
  const server = legionServer([setting]);
  const section = await renderSection({
    ...server,
    get: (project) =>
      project === "CORE"
        ? Promise.reject(new ApiError(503, { code: "UNAVAILABLE", error: "try again" }))
        : server.get(project),
  });

  expect(await section.findByText("Could not load the Legion daemons.")).toBeDefined();
  expect(section.queryByRole("cell", { name: "ACME" })).toBeNull();
});

test("naming a project's daemon sends the PUT and lists what the server stored", async () => {
  const user = userEvent.setup();
  const server = legionServer([]);
  const putLegionDaemon = spyOn(api, "putLegionDaemon").mockImplementation(server.put);
  spies.push(putLegionDaemon);
  const section = await renderSection(server);

  await fillDaemonForm("http://127.0.0.1:9731", user);
  await user.click(section.getByRole("button", { name: "Save Legion daemon" }));

  await waitFor(() =>
    expect(putLegionDaemon).toHaveBeenLastCalledWith("ACME", "http://127.0.0.1:9731", keyedAttempt)
  );
  expect(await section.findByRole("cell", { name: "http://127.0.0.1:9731" })).toBeDefined();
  // The form is empty again, ready for the next project's daemon.
  await waitFor(() =>
    expect(section.getByLabelText("Legion daemon state URL")).toHaveProperty("value", "")
  );
  expect(section.getByRole("combobox", { name: "Legion project" })).toHaveTextContent(
    "Choose a project"
  );
});

test("removing a project's daemon sends the DELETE and drops its row", async () => {
  const user = userEvent.setup();
  const server = legionServer([setting]);
  const deleteLegionDaemon = spyOn(api, "deleteLegionDaemon").mockImplementation(server.remove);
  spies.push(deleteLegionDaemon);
  const section = await renderSection(server);

  await user.click(
    await section.findByRole("button", { name: "Remove the Legion daemon of ACME" })
  );

  await waitFor(() => expect(deleteLegionDaemon).toHaveBeenLastCalledWith("ACME", keyedAttempt));
  expect(await section.findByText("No project names a Legion daemon yet.")).toBeDefined();
});

test("a refusal the server made is shown as the server wrote it, and the row goes back", async () => {
  const user = userEvent.setup();
  const putLegionDaemon = spyOn(api, "putLegionDaemon").mockRejectedValue(
    new ApiError(403, {
      code: "SCOPE_FORBIDDEN",
      error: "this credential names one project and cannot write a deployment setting",
    })
  );
  spies.push(putLegionDaemon);
  const section = await renderSection(legionServer([]));

  await fillDaemonForm("http://127.0.0.1:9731", user);
  await user.click(section.getByRole("button", { name: "Save Legion daemon" }));

  await waitFor(() =>
    expect(section.getByRole("alert").textContent).toContain(
      "this credential names one project and cannot write a deployment setting"
    )
  );
  expect(section.getByText("No project names a Legion daemon yet.")).toBeDefined();
  // The refused save keeps what the reader typed, and its Retry sends it again.
  expect(section.getByLabelText("Legion daemon state URL")).toHaveProperty(
    "value",
    "http://127.0.0.1:9731"
  );
  await user.click(section.getByRole("button", { name: "Retry" }));
  await waitFor(() => expect(putLegionDaemon).toHaveBeenCalledTimes(2));
});

// The field refuses what the route refuses, in the route's own words, rather than sending a URL
// the server is bound to turn down.
test("a URL with a path is refused by the field, in the words the route uses", async () => {
  const user = userEvent.setup();
  const server = legionServer([]);
  const putLegionDaemon = spyOn(api, "putLegionDaemon").mockImplementation(server.put);
  spies.push(putLegionDaemon);
  const section = await renderSection(server);

  await fillDaemonForm("http://127.0.0.1:9731/legion/v1/state", user);
  await user.click(section.getByRole("button", { name: "Save Legion daemon" }));

  expect((await section.findByRole("alert")).textContent).toContain(
    "state_url must be an absolute http(s) URL with a host and no path"
  );
  // No Retry: the URL has to change first.
  expect(section.queryByRole("button", { name: "Retry" })).toBeNull();
  expect(putLegionDaemon).not.toHaveBeenCalled();
});

test.each([
  ["", "", "state_url is required"],
  ["https://daemon.example/", "https://daemon.example", ""],
  ["  http://127.0.0.1:9731 ", "http://127.0.0.1:9731", ""],
  ["ftp://daemon.example", "", "state_url must be an absolute http(s) URL with a host and no path"],
  ["daemon.example", "", "state_url must be an absolute http(s) URL with a host and no path"],
  ["https://u:p@daemon.example", "", "state_url must carry no user, password, query or fragment"],
  ["https://daemon.example?x=1", "", "state_url must carry no user, password, query or fragment"],
  ["https://daemon.example#top", "", "state_url must carry no user, password, query or fragment"],
])("the field reads %p as %p, refusing it with %p", (raw, url, refusal) => {
  expect(legionStateUrl(raw)).toEqual({ refusal, url });
});

// A daemon's save the reader stopped may have been made: the section says so, and that its Retry
// sends the same `PUT` again. The section is drawn on the real clock, so every read it makes has
// answered before the clock is held for the save.
test("a daemon save the reader stopped says Retry sends it again, not that it failed", async () => {
  const putLegionDaemon = spyOn(api, "putLegionDaemon").mockRejectedValue(
    new NetworkError("/api/v1/projects/ACME/legion/daemon", new TypeError("Failed to fetch"))
  );
  spies.push(putLegionDaemon);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const section = await renderSection(legionServer([]), true, queryClient);
  await fillDaemonForm("http://127.0.0.1:9731");

  jest.useFakeTimers();
  try {
    const user = userOnFakeClock();
    await user.click(section.getByRole("button", { name: "Save Legion daemon" }));
    await stopTheLateWrite(queryClient);

    expect(alertNote()).toBe(
      stoppedWriteNote("the Legion daemon of ACME", "saved", {
        method: "PUT",
        stopped: new SendStoppedError(),
      })
    );
  } finally {
    realClock();
  }
});

test("a daemon removal the reader stopped says Retry makes it again, not that it failed", async () => {
  const deleteLegionDaemon = spyOn(api, "deleteLegionDaemon").mockRejectedValue(
    new NetworkError("/api/v1/projects/ACME/legion/daemon", new TypeError("Failed to fetch"))
  );
  spies.push(deleteLegionDaemon);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const section = await renderSection(legionServer([setting]), true, queryClient);
  const remove = await section.findByRole("button", { name: "Remove the Legion daemon of ACME" });

  jest.useFakeTimers();
  try {
    await userOnFakeClock().click(remove);
    await stopTheLateWrite(queryClient);

    expect(alertNote()).toBe(
      stoppedWriteNote("the removal of ACME's Legion daemon", "made", {
        method: "DELETE",
        stopped: new SendStoppedError(),
      })
    );
  } finally {
    realClock();
  }
});

test("a reader who is not a person is shown the daemons and offered no control", async () => {
  const section = await renderSection(legionServer([setting]), false);

  expect(await section.findByRole("cell", { name: "http://127.0.0.1:9731" })).toBeDefined();
  expect(section.queryByLabelText("Legion daemon state URL")).toBeNull();
  expect(section.queryByLabelText("Legion project")).toBeNull();
  expect(section.queryByRole("button", { name: "Save Legion daemon" })).toBeNull();
  expect(section.queryByRole("button", { name: "Remove the Legion daemon of ACME" })).toBeNull();
  expect(section.getByText(/Sign in to name one\./)).toBeDefined();
});

/** `server` with every read it is asked recorded by project, in order, and every write held
 *  until the row answers it (`answer`): the write reaches the server's rows only then, or, with
 *  `savedFirst`, at once, its answer alone held. Once `holdReads` is called, each read answers
 *  what the server held when it was asked, but only as the row lets it go - the oldest first
 *  (`releaseRead`), or all (`releaseReads`, which also ends the holding). */
function heldWrites(
  server: LegionServer,
  { savedFirst = false }: { readonly savedFirst?: boolean } = {}
) {
  const reads: string[] = [];
  const answer = Promise.withResolvers<void>();
  const heldReads: (() => void)[] = [];
  let holding = false;
  const held: LegionServer = {
    get: async (project) => {
      reads.push(project);
      const row = await server.get(project);
      if (holding) {
        const released = Promise.withResolvers<void>();
        heldReads.push(released.resolve);
        await released.promise;
      }
      return row;
    },
    put: async (project, stateUrl) => {
      if (savedFirst) {
        const saved = await server.put(project, stateUrl);
        await answer.promise;
        return saved;
      }
      await answer.promise;
      return server.put(project, stateUrl);
    },
    remove: async (project) => {
      if (savedFirst) {
        await server.remove(project);
        await answer.promise;
        return;
      }
      await answer.promise;
      return server.remove(project);
    },
  };
  return {
    answer: () => answer.resolve(),
    holdReads: () => {
      holding = true;
    },
    reads,
    releaseRead: () => heldReads.shift()?.(),
    releaseReads: () => {
      holding = false;
      for (const release of heldReads.splice(0)) release();
    },
    server: held,
  };
}

// Dispatch takes this page's save at once, and another browser then names a daemon of its own for
// the project, which this page hears while its save's answer is still on the way. The save holds
// nothing, so the read asked then shows the other browser's daemon, and the late answer leaves it.
test("another browser's daemon of the project shows while this page's save is out, and the save's late answer does not undo it", async () => {
  const user = userEvent.setup();
  const queryClient = new DispatchQueryClient({ defaultOptions: { queries: { retry: false } } });
  const server = legionServer([setting]);
  const held = heldWrites(server, { savedFirst: true });
  const putLegionDaemon = spyOn(api, "putLegionDaemon").mockImplementation(held.server.put);
  spies.push(putLegionDaemon);
  const section = await renderSection(held.server, true, queryClient);

  await section.findByRole("cell", { name: "http://127.0.0.1:9731" });
  await fillDaemonForm("https://daemon.example", user);
  await user.click(section.getByRole("button", { name: "Save Legion daemon" }));
  await waitFor(() =>
    expect(putLegionDaemon).toHaveBeenCalledWith("ACME", "https://daemon.example", keyedAttempt)
  );
  expect(shownUrls()).toEqual(["https://daemon.example"]);

  await server.put("ACME", "https://elsewhere.example");
  const asked = held.reads.length;
  await act(async () => {
    void queryClient.invalidateQueries({ queryKey: legionDaemonQuery("ACME").queryKey });
    await settle();
  });
  expect(held.reads.slice(asked)).toContain("ACME");
  await waitFor(() => expect(shownUrls()).toEqual(["https://elsewhere.example"]));
  expect(queryClient.isMutating()).toBe(1);

  await act(async () => {
    held.answer();
  });
  await waitFor(() => expect(queryClient.isMutating()).toBe(0));
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(shownUrls()).toEqual(["https://elsewhere.example"]);
});

test("another browser's daemon of the project shows while this page's removal is out, and the removal's late answer does not undo it", async () => {
  const user = userEvent.setup();
  const queryClient = new DispatchQueryClient({ defaultOptions: { queries: { retry: false } } });
  const server = legionServer([setting]);
  const held = heldWrites(server, { savedFirst: true });
  const deleteLegionDaemon = spyOn(api, "deleteLegionDaemon").mockImplementation(
    held.server.remove
  );
  spies.push(deleteLegionDaemon);
  const section = await renderSection(held.server, true, queryClient);

  await user.click(
    await section.findByRole("button", { name: "Remove the Legion daemon of ACME" })
  );
  await waitFor(() => expect(deleteLegionDaemon).toHaveBeenCalledWith("ACME", keyedAttempt));
  expect(shownUrls()).toEqual([]);

  await server.put("ACME", "https://elsewhere.example");
  const asked = held.reads.length;
  await act(async () => {
    void queryClient.invalidateQueries({ queryKey: legionDaemonQuery("ACME").queryKey });
    await settle();
  });
  expect(held.reads.slice(asked)).toContain("ACME");
  await waitFor(() => expect(shownUrls()).toEqual(["https://elsewhere.example"]));
  expect(queryClient.isMutating()).toBe(1);

  await act(async () => {
    held.answer();
  });
  await waitFor(() => expect(queryClient.isMutating()).toBe(0));
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(shownUrls()).toEqual(["https://elsewhere.example"]);
});

// The save shows its row in the step of the press: whatever reads the project then reads the URL
// just saved, not the one from before it.
test("a daemon's save is in the project's query in the step of the press", async () => {
  const queryClient = new DispatchQueryClient({ defaultOptions: { queries: { retry: false } } });
  const held = heldWrites(legionServer([setting]));
  const putLegionDaemon = spyOn(api, "putLegionDaemon").mockImplementation(held.server.put);
  spies.push(putLegionDaemon);
  const section = await renderSection(held.server, true, queryClient);

  await section.findByRole("cell", { name: "http://127.0.0.1:9731" });
  await fillDaemonForm("https://daemon.example");
  // The form's own submit, and the check in the same step: user-event has no form for it.
  fireEvent.submit(
    section.getByLabelText("Legion daemon state URL").closest("form") as HTMLFormElement
  );
  expect(queryClient.getQueryData(legionDaemonQuery("ACME").queryKey)).toMatchObject({
    project: "ACME",
    state_url: "https://daemon.example",
  });

  await act(async () => {
    held.answer();
  });
  await waitFor(() => expect(queryClient.isMutating()).toBe(0));
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(shownUrls()).toEqual(["https://daemon.example"]);
});

// A refused save puts back the row it showed at the press itself, before the project is read
// again: the read the save settles into is held here, so only the refusal can put it back.
test("a refused save puts its project's row back before the project is read again", async () => {
  const user = userEvent.setup();
  const held = heldWrites(legionServer([setting]));
  const refused = Promise.withResolvers<void>();
  const putLegionDaemon = spyOn(api, "putLegionDaemon").mockImplementation(async () => {
    await refused.promise;
    throw new ApiError(403, { code: "SCOPE_FORBIDDEN", error: "not yours to name" });
  });
  spies.push(putLegionDaemon);
  const section = await renderSection(held.server);

  await section.findByRole("cell", { name: "http://127.0.0.1:9731" });
  await fillDaemonForm("https://daemon.example", user);
  held.holdReads();
  await user.click(section.getByRole("button", { name: "Save Legion daemon" }));
  expect(shownUrls()).toEqual(["https://daemon.example"]);
  await act(async () => {
    refused.resolve();
  });

  expect(await section.findByText(/not yours to name/)).toBeDefined();
  expect(shownUrls()).toEqual(["http://127.0.0.1:9731"]);
  await act(async () => {
    held.releaseReads();
    await settle();
  });
});

// A read of the project out when a save's answer lands, asked while the save was out, would put
// the URL from before the press back over the one the reader just saved.
test("a read of a project out when its daemon's save is answered does not put back the old URL", async () => {
  const user = userEvent.setup();
  const queryClient = new DispatchQueryClient({ defaultOptions: { queries: { retry: false } } });
  const held = heldWrites(legionServer([setting]));
  const putLegionDaemon = spyOn(api, "putLegionDaemon").mockImplementation(held.server.put);
  spies.push(putLegionDaemon);
  const section = await renderSection(held.server, true, queryClient);

  await section.findByRole("cell", { name: "http://127.0.0.1:9731" });
  await fillDaemonForm("https://daemon.example", user);
  await user.click(section.getByRole("button", { name: "Save Legion daemon" }));
  await waitFor(() =>
    expect(putLegionDaemon).toHaveBeenCalledWith("ACME", "https://daemon.example", keyedAttempt)
  );

  held.holdReads();
  await act(async () => {
    void queryClient.invalidateQueries({ queryKey: legionDaemonQuery("ACME").queryKey });
    await settle();
  });
  await act(async () => {
    held.answer();
  });
  await waitFor(() =>
    expect(section.getByLabelText("Legion daemon state URL")).toHaveProperty("value", "")
  );
  expect(shownUrls()).toEqual(["https://daemon.example"]);

  await act(async () => {
    held.releaseRead();
    await settle();
  });
  expect(shownUrls()).toEqual(["https://daemon.example"]);

  await act(async () => {
    held.releaseReads();
    await settle();
  });
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(shownUrls()).toEqual(["https://daemon.example"]);
});
