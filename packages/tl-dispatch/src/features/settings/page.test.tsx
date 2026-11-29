import { afterEach, beforeEach, describe, expect, type Mock, spyOn, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { api } from "@/upstream/api";
import { pageAt, renderApp } from "../../../tests/app";
import { SettingsPage } from "./page";

/** Every read of the page, answered empty; the broker's pending read is each test's own. */
function answerEmpty(): Mock<(...args: never[]) => unknown>[] {
  return [
    spyOn(api, "getDeliverySettings").mockResolvedValue(null),
    spyOn(api, "getLegionDaemon").mockResolvedValue(null),
    spyOn(api, "getSignIns").mockResolvedValue({ signins: [] }),
    spyOn(api, "getCredentialGrants").mockResolvedValue({ grants: [] }),
    spyOn(api, "listAgentTokens").mockResolvedValue([]),
    spyOn(api, "listArchitectureSources").mockResolvedValue([]),
    spyOn(api, "listProjectDefaultAssignees").mockResolvedValue([]),
    spyOn(api, "listProjects").mockResolvedValue([]),
    spyOn(api, "whoAmI").mockResolvedValue({ event_head: "0", kind: "user", login: "alice" }),
  ] as Mock<(...args: never[]) => unknown>[];
}

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const sectionNames = () =>
  screen.getAllByRole("region").map((region) => region.getAttribute("aria-labelledby"));

describe("Settings", () => {
  let spies: Mock<(...args: never[]) => unknown>[] = [];
  beforeEach(() => {
    spies = answerEmpty();
  });
  afterEach(() => {
    for (const spy of spies) spy.mockRestore();
  });

  test("is one column of sections under the page's header, in upstream's order", async () => {
    spies.push(spyOn(api, "getCredentialPending").mockResolvedValue({ pending: [] }));
    renderApp(<SettingsPage />, { client: client() });
    expect(screen.getByRole("heading", { level: 1, name: "Settings" })).toBeTruthy();
    await screen.findByRole("region", { name: "Live grants" });
    expect(sectionNames()).toEqual([
      "projects-heading",
      "agent-tokens-heading",
      "credential-grants-heading",
      "signins-heading",
      "architecture-sources-heading",
      "delivery-timeline-heading",
      "issue-page-preview-heading",
      "legion-daemons-heading",
    ]);
  });

  test("sits in the frame the machine login page has: the bar stays and only the body scrolls", () => {
    const frame = (path: string) => {
      const layout = pageAt(path)?.layout;
      return { fillsViewport: layout?.fillsViewport, flush: layout?.flush };
    };
    expect(frame("/settings")).toEqual({ fillsViewport: true, flush: true });
    expect(frame("/settings")).toEqual(frame("/credentials/machine"));
  });

  test("lists no grants and no sign-ins on a Dispatch with no secrets broker", async () => {
    const pending = spyOn(api, "getCredentialPending").mockResolvedValue(null);
    spies.push(pending);
    renderApp(<SettingsPage />, { client: client() });
    await waitFor(() => expect(pending).toHaveBeenCalledTimes(1));
    await screen.findByRole("region", { name: "Legion" });
    expect(screen.queryByRole("region", { name: "Live grants" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Sign-ins" })).toBeNull();
  });

  test("Preview's switch turns the new issue page on and off, in this browser", async () => {
    spies.push(spyOn(api, "getCredentialPending").mockResolvedValue(null));
    const user = userEvent.setup();
    renderApp(<SettingsPage />, { client: client() });
    const toggle = screen.getByRole("switch", {
      name: "New issue page",
      description: "Shows an issue as the new page, which is not finished. Kept in this browser.",
    });
    const before = toggle.getAttribute("aria-checked");
    await user.click(toggle);
    expect(toggle.getAttribute("aria-checked")).toBe(before === "true" ? "false" : "true");
    await user.click(toggle);
    expect(toggle.getAttribute("aria-checked")).toBe(before);
  });
});
