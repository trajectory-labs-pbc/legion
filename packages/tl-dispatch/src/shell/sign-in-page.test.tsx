import { afterEach, describe, expect, test } from "bun:test";
import type { QueryClient } from "@tanstack/react-query";
import { plainWrite, writesOf } from "@/upstream/writes";
import { renderApp } from "../../tests/app";
import { settle } from "../../tests/react";
import { pressWrite, reader, signedInClient } from "../../tests/writes";
import { SignInPage } from "./sign-in-page";

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
});

function mount(client: QueryClient, path = "/") {
  const view = renderApp(<SignInPage />, { client, path });
  mounted.push(view);
  return view.container;
}

describe("SignInPage", () => {
  test("SHL-17 the sign-in page names the changes it keeps for the person last signed in", async () => {
    const client = signedInClient();
    const container = mount(client);
    // A change is kept once its request is known, so a reload can send it again.
    await pressWrite(client, {
      write: (bounds) => {
        bounds.sent?.({ body: { status: "done" }, method: "PATCH", path: "/api/v1/issues/AB-1" });
        return new Promise<never>(() => {});
      },
    });
    const kept = container.querySelector('[aria-label="Kept changes"]');
    expect(kept?.textContent).toBe("Kept until you sign in again as reader:AB-1 set to done");
  });

  test("SHL-50 signing in returns to the page the person was at, its query included", () => {
    const link = mount(signedInClient(), "/issues/AB-1?tab=plan").querySelector("a");
    expect(link?.getAttribute("href")).toBe("/auth/start?next=%2Fissues%2FAB-1%3Ftab%3Dplan");
  });

  test("SHL-51 the sign-in link is described by the changes that leaving drops", async () => {
    const client = signedInClient();
    const link = mount(client).querySelector("a");
    expect(link).not.toHaveAttribute("aria-describedby");
    writesOf(client).signedIn(reader.login);
    await settle(async () => {
      void writesOf(client)
        .run({
          detail: null,
          kind: plainWrite,
          label: "Approval of a machine login",
          method: "POST",
          presentation: "indicator",
          stored: false,
          write: () => new Promise<never>(() => {}),
        })
        .catch(() => undefined);
    });
    expect(link).toHaveAccessibleDescription(/^Leaving this page drops this\./);
  });
});
