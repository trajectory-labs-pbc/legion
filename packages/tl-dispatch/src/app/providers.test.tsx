import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { QueryClient, useQueryClient } from "@tanstack/react-query";
import { http } from "msw";
import { useAddress } from "@/navigation/hooks";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { json, waitFor } from "../../tests/network";
import { render, settle } from "../../tests/react";
import { answerRequests } from "../../tests/upstream";
import { AppProviders } from "./providers";

const start = `${window.location.pathname}${window.location.search}`;
const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  window.history.replaceState(null, "", start);
});

describe("AppProviders", () => {
  test("SHL-1 a page reads through the app's query client and on the browser's address", () => {
    window.history.replaceState(null, "", "/issues/AB-1?tab=plan");
    const client = new QueryClient();
    const seen: { client?: QueryClient; address?: string } = {};
    function Page() {
      seen.client = useQueryClient();
      const { pathname, search } = useAddress();
      seen.address = `${pathname}${search}`;
      return null;
    }
    mounted.push(
      render(
        <AppProviders client={client}>
          <Page />
        </AppProviders>
      )
    );
    expect(seen.client).toBe(client);
    expect(seen.address).toBe("/issues/AB-1?tab=plan");
  });

  test("SHL-37 once Dispatch serves only a newer build, the tab regaining focus offers a reload", async () => {
    // A script naming the page's entry chunk, as a built page's module script does; its type
    // keeps the browser from loading it.
    const entry = document.createElement("script");
    entry.type = "application/json";
    entry.src = "/assets/index-current.js";
    document.head.append(entry);
    const reload = spyOn(window.location, "reload").mockImplementation(() => undefined);
    mounted.push({
      unmount: () => {
        entry.remove();
        reload.mockRestore();
      },
    });
    answerRequests(
      http.get("/api/v1/dashboard/builds", () =>
        json({ serving: "/assets/index-new.js", live: ["/assets/index-new.js"] })
      )
    );
    mounted.push(render(<AppProviders client={new QueryClient()}>{null}</AppProviders>));
    settle(() => window.dispatchEvent(new Event("focus")));
    const notice = () => document.body.querySelector('[aria-label="A new version is available"]');
    await waitFor(() => notice() !== null);
    settle(() =>
      [...(notice()?.querySelectorAll("button") ?? [])]
        .find((button) => button.textContent === "Reload")
        ?.click()
    );
    expect(reload).toHaveBeenCalledTimes(1);
  });

  test("SHL-47 from an issue's address with ?issue_page=new, a link to another of its addresses carries it and a move by it keeps it; a link to another issue carries nothing", () => {
    window.history.replaceState(null, "", "/issues/AB-1/activity?issue_page=new");
    const seen: { address?: string } = {};
    function Page() {
      const { pathname, search } = useAddress();
      seen.address = `${pathname}${search}`;
      return (
        <>
          <PageLink page={routes.issue.issue} params={{ key: "AB-1" }}>
            AB-1
          </PageLink>
          <PageLink page={routes.issue.issue} params={{ key: "CD-2" }}>
            CD-2
          </PageLink>
        </>
      );
    }
    mounted.push(
      render(
        <AppProviders client={new QueryClient()}>
          <Page />
        </AppProviders>
      )
    );
    const link = (name: string) =>
      [...document.body.querySelectorAll("a")].find((anchor) => anchor.textContent === name);
    expect(link("AB-1")?.getAttribute("href")).toBe("/issues/AB-1?issue_page=new");
    expect(link("CD-2")?.getAttribute("href")).toBe("/issues/CD-2");
    settle(() => link("AB-1")?.click());
    expect(seen.address).toBe("/issues/AB-1?issue_page=new");
    expect(window.location.search).toBe("?issue_page=new");
  });

  test("SHL-63 from an issue's address with ?threads=1, a link to another of its addresses carries it; a link to another issue does not", () => {
    window.history.replaceState(null, "", "/issues/AB-1/threads?threads=1");
    mounted.push(
      render(
        <AppProviders client={new QueryClient()}>
          <PageLink page={routes.issue.issue} params={{ key: "AB-1" }}>
            AB-1
          </PageLink>
          <PageLink page={routes.issue.issue} params={{ key: "CD-2" }}>
            CD-2
          </PageLink>
        </AppProviders>
      )
    );
    const hrefs = [...document.body.querySelectorAll("a")].map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(["/issues/AB-1?threads=1", "/issues/CD-2"]);
  });
});
