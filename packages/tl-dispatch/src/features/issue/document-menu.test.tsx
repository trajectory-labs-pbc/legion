import { afterEach, expect, mock, spyOn, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api } from "@/upstream/api";
import type { Version } from "@/upstream/contract";
import { mount } from "../../../tests/mount";
import { DocumentMenu } from "./document-menu";

afterEach(() => {
  mock.restore();
});

const version = (number: number): Version => ({
  authors: [],
  created_at: "2026-10-01T00:00:00Z",
  named: false,
  number,
  summary: null,
});

const page = (numbers: readonly number[], offset: number) => ({
  items: numbers.map(version),
  limit: 50,
  offset,
  total: 4,
});

const listed = () =>
  screen
    .getAllByRole("menuitemradio")
    .map((row) => row.textContent)
    .slice(1);

/** The menu of a document with four versions, whose issue's read carries the latest alone. */
async function openMenu() {
  const user = userEvent.setup();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  mount(
    <QueryClientProvider client={client}>
      <DocumentMenu
        closed={false}
        onShowDiffChange={() => {}}
        onVersionChange={() => {}}
        showDiff={false}
        title="Spec"
        toolbar={{
          artifactId: "artifact-1",
          connection: "connected",
          copyBlockLink: () => Promise.resolve(true),
          isNamingVersion: false,
          pending: undefined,
          requestNamedVersion: () => {},
          versionCount: 4,
          versions: [version(4)],
        }}
        version={undefined}
      />
    </QueryClientProvider>
  );
  await user.click(screen.getByRole("button", { name: "Spec options" }));
  return user;
}

test("ISS-37 the open version menu lists the versions the issue's read leaves out, a page at a time", async () => {
  const read = spyOn(api, "listArtifactVersions").mockImplementation(async (_id, offset) =>
    offset === 0 ? page([4, 3], 0) : page([2, 1], offset)
  );
  const user = await openMenu();
  await user.click(await screen.findByRole("menuitem", { name: "Load older versions" }));
  await screen.findByRole("menuitemradio", { name: "Version 1" });
  expect(listed()).toEqual(["Version 4", "Version 3", "Version 2", "Version 1"]);
  expect(screen.queryByRole("menuitem", { name: /older versions/ })).toBeNull();
  expect(read.mock.calls.map(([, offset]) => offset)).toEqual([0, 2]);
});

test("ISS-37 a refused read of the versions keeps those listed and offers a retry", async () => {
  const read = spyOn(api, "listArtifactVersions").mockRejectedValueOnce(new Error("refused"));
  const user = await openMenu();
  const retry = await screen.findByRole("menuitem", { name: "Retry loading versions" });
  expect(listed()).toEqual(["Version 4"]);
  read.mockResolvedValue(page([4, 3, 2, 1], 0));
  await user.click(retry);
  await screen.findByRole("menuitemradio", { name: "Version 1" });
});
