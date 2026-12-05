import { afterEach, expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import type { ReactNode } from "react";

import { renderApp } from "../../../tests/app";
import type { Move } from "../../../tests/navigation";
import { settle } from "../../../tests/react";
import { ListPageView } from "./list-page-view";
import { drawnShirts, SHIRTS, SHIRTS_SOURCE } from "./shirts.fixture";
import { useListPage } from "./use-list-page";
import { useListRoute } from "./use-list-route";

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  drawnShirts.splice(0);
  routes.splice(0);
});

function Shirts(): ReactNode {
  const page = useListPage(SHIRTS, useListRoute(SHIRTS), SHIRTS_SOURCE);
  return <ListPageView icon={null} page={page} />;
}

function useShirtsRoute() {
  return useListRoute(SHIRTS);
}
const routes: ReturnType<typeof useShirtsRoute>[] = [];
function ShirtsRoute(): ReactNode {
  routes.push(useShirtsRoute());
  return null;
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

test("the route reads a filter of the list by its key, and throws on a key the list lacks", () => {
  mounted.push(renderApp(<ShirtsRoute />, { path: "/shirts?view=all&size=m&size=s" }));
  const [route] = routes;
  expect(route.chosen("size")).toEqual(["m", "s"]);
  // @ts-expect-error the list has no `colour` filter
  expect(() => route.chosen("colour")).toThrow('the address has no filter "colour"');
});
