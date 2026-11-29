import { afterEach, describe, expect, mock, spyOn, test } from "bun:test";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";

import type { DeliverySessionGroup } from "@/data/delivery-session-groups";
import { ApiError, api } from "@/upstream/api";
import { renderApp } from "../../../tests/app";
import { settle } from "../../../tests/react";
import { SessionGroupsSheet } from "./session-groups";

const someone = { id: "octocat", kind: "user" };
const crew: DeliverySessionGroup = {
  created_at: "2026-11-01T00:00:00Z",
  created_by: someone,
  id: "1",
  name: "Release crew",
  sessions: ["s2"],
  updated_at: "2026-11-01T00:00:00Z",
  updated_by: someone,
};
const titles = { s1: "Planner one", s2: "Planner two" };
const counts = { s1: 3, s2: 1 };

let regroup: (groups: readonly DeliverySessionGroup[]) => void = () => {};

/** The sheet, open, over groups a test can change as Dispatch's next answer would. */
function Editor({ initial }: { initial: readonly DeliverySessionGroup[] }): ReactNode {
  const [groups, setGroups] = useState(initial);
  regroup = (next) => settle(() => setGroups(next));
  return (
    <SessionGroupsSheet
      counts={counts}
      groups={groups}
      onOpenChange={() => {}}
      open
      titles={titles}
    />
  );
}
const draw = (groups: readonly DeliverySessionGroup[] = [crew]) =>
  renderApp(<Editor initial={groups} />);

const groupCard = (name: string) => screen.getByRole("group", { name });
const box = (name: string) => screen.getByRole("checkbox", { name });
const nameField = () => screen.getByRole("textbox", { name: "New group name" }) as HTMLInputElement;

afterEach(() => {
  mock.restore();
});

describe("the session groups", () => {
  test("DLV-20 the sheet lists the window's sessions, the busiest first, each with its pull requests and its group", async () => {
    draw();
    const sessions = await screen.findByRole("list", { name: "Sessions in this window" });
    expect(
      within(sessions)
        .getAllByRole("listitem")
        .map((row) => row.textContent)
    ).toEqual(["Planner one↗3 PRs", "Planner two↗1 PR · Release crew"]);
    expect(
      within(groupCard("Release crew")).getByRole("button", { name: "Remove Planner two" })
    ).toBeDefined();
  });

  test("DLV-21 ticked sessions and a name make a group, and the name and the ticks go once it lands", async () => {
    const create = spyOn(api, "createDeliverySessionGroup").mockResolvedValue({
      ...crew,
      id: "2",
      name: "Crew",
      sessions: ["s1"],
    });
    draw();
    const make = screen.getByRole("button", { name: "Create group" });
    expect(make.hasAttribute("disabled")).toBe(true);
    await userEvent.click(box("Planner one"));
    await userEvent.type(nameField(), "Crew");
    await userEvent.click(make);
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create.mock.calls[0]?.[0]).toEqual({ name: "Crew", sessions: ["s1"] });
    await waitFor(() => expect(nameField().value).toBe(""));
    expect(box("Planner one").getAttribute("aria-checked")).toBe("false");
  });

  test("DLV-22 a group renames, takes the ticked sessions, loses a member and deletes, each one request, and its buttons wait while one is out", async () => {
    const update = spyOn(api, "updateDeliverySessionGroup").mockResolvedValue(crew);
    let land: () => void = () => {};
    const remove = spyOn(api, "deleteDeliverySessionGroup").mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          land = resolve;
        })
    );
    draw();
    const card = () => groupCard("Release crew");
    const rename = within(card()).getByRole("textbox", { name: "Name of Release crew" });
    await userEvent.clear(rename);
    await userEvent.type(rename, "Ship crew");
    await userEvent.click(within(card()).getByRole("button", { name: "Rename" }));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    expect(update.mock.calls[0]?.slice(0, 2)).toEqual(["1", { name: "Ship crew" }]);

    await userEvent.click(box("Planner one"));
    await userEvent.click(within(card()).getByRole("button", { name: "Add selected" }));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(2));
    expect(update.mock.calls[1]?.slice(0, 2)).toEqual(["1", { add: ["s1"] }]);

    await userEvent.click(within(card()).getByRole("button", { name: "Remove Planner two" }));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(3));
    expect(update.mock.calls[2]?.slice(0, 2)).toEqual(["1", { remove: ["s2"] }]);

    await userEvent.click(within(card()).getByRole("button", { name: "Delete group" }));
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
    expect(remove.mock.calls[0]?.[0]).toBe("1");
    for (const name of ["Delete group", "Remove Planner two"]) {
      expect(within(card()).getByRole("button", { name }).hasAttribute("disabled")).toBe(true);
    }
    settle(() => land());
    await waitFor(() =>
      expect(
        within(card()).getByRole("button", { name: "Delete group" }).hasAttribute("disabled")
      ).toBe(false)
    );
  });

  test("DLV-23 a refusal shows as Dispatch wrote it, naming the change, and goes once its group is renamed", async () => {
    spyOn(api, "createDeliverySessionGroup").mockRejectedValue(
      new ApiError(409, {
        code: "SESSION_IN_GROUP",
        error: 'session s2 is already in the group "Release crew"; remove it there first',
      })
    );
    spyOn(api, "deleteDeliverySessionGroup").mockRejectedValue(
      new ApiError(403, { code: "FORBIDDEN", error: "only its maker may delete a group" })
    );
    draw();
    await userEvent.click(box("Planner two"));
    await userEvent.type(nameField(), "Other");
    await userEvent.click(screen.getByRole("button", { name: "Create group" }));
    expect(
      await screen.findByText(
        `Couldn't save the new group Other — session s2 is already in the group "Release crew"; remove it there first`
      )
    ).toBeDefined();

    await userEvent.click(
      within(groupCard("Release crew")).getByRole("button", { name: "Delete group" })
    );
    expect(
      await screen.findByText(
        "Couldn't save the deletion of the group Release crew — only its maker may delete a group"
      )
    ).toBeDefined();
    regroup([{ ...crew, name: "Ship crew", updated_at: "2026-11-02T00:00:00Z" }]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("DLV-24 a group made with its answer lost clears the form and says so, and a second press makes nothing", async () => {
    const create = spyOn(api, "createDeliverySessionGroup").mockRejectedValue(
      new ApiError(409, { code: "KEY_COMMITTED", error: "made; the answer was lost" })
    );
    draw();
    await userEvent.click(box("Planner one"));
    await userEvent.type(nameField(), "Crew");
    await userEvent.click(screen.getByRole("button", { name: "Create group" }));
    const made = await screen.findByRole("status");
    expect(made.textContent).toBe(
      "The group “Crew” was made, but Dispatch lost its answer, so it may take a moment to appear."
    );
    expect(screen.queryByRole("alert")).toBeNull();
    expect(nameField().value).toBe("");
    expect(box("Planner one").getAttribute("aria-checked")).toBe("false");
    expect(screen.getByRole("button", { name: "Create group" }).hasAttribute("disabled")).toBe(
      true
    );
    expect(create).toHaveBeenCalledTimes(1);
  });
});
