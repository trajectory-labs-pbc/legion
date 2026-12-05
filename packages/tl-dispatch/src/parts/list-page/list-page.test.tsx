import { afterEach, expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import type { ReactNode } from "react";

import { renderApp } from "../../../tests/app";
import type { Move } from "../../../tests/navigation";
import { settle } from "../../../tests/react";
import { ListPageView } from "./list-page-view";
import { drawnShirts, SHIRTS } from "./shirts.fixture";
import { useListPage } from "./use-list-page";

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  drawnShirts.splice(0);
});

function Shirts(): ReactNode {
  return <ListPageView icon={null} page={useListPage(SHIRTS)} />;
}

const titles = () => screen.getAllByRole("link").map((row) => row.textContent);

test("a change of order or of filters draws again no row whose scope is the same", async () => {
  const move: Move = {};
  mounted.push(renderApp(<Shirts />, { path: "/shirts?view=all", move }));
  expect(titles()).toEqual(["a", "b", "c"]);
  drawnShirts.splice(0);
  await settle(async () => move.to?.("/shirts?view=all&order=size"));
  await settle(async () => move.to?.("/shirts?view=all&size=m"));
  expect(titles()).toEqual(["b", "c"]);
  expect(drawnShirts).toEqual([]);
});

test("an unknown view draws the first view's list and is named, with a way back", () => {
  mounted.push(renderApp(<Shirts />, { path: "/shirts?view=zzz&size=m" }));
  expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("All shirts");
  expect(titles()).toContain("b");
  expect(
    screen.getByText('This address names view "zzz", which Dispatch does not know.')
  ).toBeTruthy();
  expect(screen.getByRole("link", { name: "Reset view" }).getAttribute("href")).toBe(
    "/shirts?view=all"
  );
});
