// The records of the Issues page's browser tests, made through upstream's api.ts `as: "agent"`, so
// a test seeds the same way in both modes (modes.ts). What only the person can write (a claim in
// their name, a pin) goes as the signed-in person (person.ts). Each test seeds its own project,
// named after the run, and reads the page narrowed to it. When the test ends the `issues` fixture
// closes the project's issues and drops the pins, so a deployed person's lists keep none of them.
import { randomBytes } from "node:crypto";

import type { UserIssueStateInput } from "@legion/contracts";
import { claimIssue, createIssue, createProject, patchIssue } from "../../../dispatch/e2e/api";
import { asPerson } from "../person";
import { test as base, deployed, expect, type Page, runName } from "../test";

const AGENT = { as: "agent" } as const;

/** A project key no other test of any run has: a letter, then nine letters or digits. */
const projectKey = () => `J${randomBytes(5).toString("hex").slice(0, 9).toUpperCase()}`;

export interface IssueFields {
  title: string;
  status?: string;
  priority?: number;
  assignee?: string;
  labels?: string[];
}

export interface SeededIssue {
  key: string;
  /** The title the row shows, after the run's name. */
  title: string;
}

/** One test's records, and what undoes them. */
export class IssuesSeed {
  private login: Promise<string> | undefined;
  private key: Promise<string> | undefined;
  private readonly issues = new Set<string>();
  private readonly pins = new Set<string>();

  constructor(private readonly page: Page) {}

  private person<T>(method: string, path: string, body?: object): Promise<T> {
    return asPerson(this.page, method, path, body);
  }

  /** The signed-in person's login. */
  reader(): Promise<string> {
    this.login ??= this.person<{ login: string }>("GET", "/auth/whoami").then((me) => me.login);
    return this.login;
  }

  /** This test's project. Locally its unowned work lands on bob, whom the reset signs in, so an
   *  issue the reader is not given stays off their Assigned to me. A deployed run's agent token
   *  acts for the reader, and the server makes them the default itself. */
  project(): Promise<string> {
    this.key ??= (async () => {
      const key = projectKey();
      const name = `${runName} issues ${key}`;
      await createProject(deployed ? { key, name } : { key, name, default_assignee: "bob" }, AGENT);
      return key;
    })();
    return this.key;
  }

  /** The Issues page's address narrowed to this test's project, with `search` beside it. */
  async address(search: readonly [string, string][] = [["view", "all"]]): Promise<string> {
    const query = new URLSearchParams([...search, ["project", await this.project()]]);
    return `/issues?${query}`;
  }

  /** Opens that address in the test's page. */
  async open(search?: readonly [string, string][]): Promise<void> {
    await this.page.goto(await this.address(search));
  }

  /** An open issue of this test's project. */
  async issue({ title, status, ...fields }: IssueFields): Promise<SeededIssue> {
    const shown = `${runName} ${title}`;
    const issue = await createIssue(
      { project: await this.project(), title: shown, force: true, ...fields },
      AGENT
    );
    this.issues.add(issue.key);
    if (status !== undefined) await patchIssue(issue.key, { status }, AGENT);
    return { key: issue.key, title: shown };
  }

  /** `count` open issues, titled `title` and their number. */
  async many(count: number, title: string): Promise<SeededIssue[]> {
    await this.project();
    return Promise.all(
      Array.from({ length: count }, (_, index) => this.issue({ title: `${title} ${index + 1}` }))
    );
  }

  /** The agent session `session`, titled `title`, claims the issue. */
  async claimBySession(key: string, session: string, title: string): Promise<void> {
    await claimIssue(key, {
      ...AGENT,
      actor: { id: session, kind: "session", origin: { session_title: title } },
    });
  }

  /** The reader claims the issue in their own name. */
  async claimByReader(key: string): Promise<void> {
    await this.person("POST", `/api/v1/issues/${key}/claim`, {});
  }

  /** The reader pins the issue. */
  async pin(key: string): Promise<void> {
    await this.person("PUT", `/api/v1/me/issues/${key}/state`, {
      pinned: true,
    } satisfies UserIssueStateInput);
    this.pins.add(key);
  }

  /** Drops the pins and closes the issues, each on its own, so one that fails leaves none of the
   *  others undone. */
  async cleanUp(): Promise<void> {
    const results = await Promise.allSettled([
      ...[...this.pins].map((key) =>
        this.person("PUT", `/api/v1/me/issues/${key}/state`, {
          pinned: false,
        } satisfies UserIssueStateInput)
      ),
      ...[...this.issues].map((key) => patchIssue(key, { status: "done" }, AGENT)),
    ]);
    const failed = results.flatMap((result) =>
      result.status === "rejected" ? [String(result.reason)] : []
    );
    expect.soft(failed, "cleanups that failed").toEqual([]);
  }
}

/** The harness's `test`, with the test's own `issues` seed. */
export const test = base.extend<{ issues: IssuesSeed }>({
  issues: async ({ page }, use) => {
    const seed = new IssuesSeed(page);
    await use(seed);
    await seed.cleanUp();
  },
});

export { expect } from "../test";
