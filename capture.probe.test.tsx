// Probe, not on the branch: writes the loading states' markup for capture.mjs. Copy it into
// src/features/machine-login/ and run it with bun test; it writes three HTML files to OUT.
import { expect, spyOn, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { PageSkeleton } from "@/loading/page-skeleton";
import { api } from "@/upstream/api";
import type { LauncherCredentialResp } from "@/upstream/contract";
import { onFakeClock, tick } from "../../../tests/upstream";
import { MachineLogins } from "./machine-logins";

const OUT = "/tmp/loading-capture/shot";

const login = (
  id: string,
  host: string,
  by: string,
  service: string | null
): LauncherCredentialResp => ({
  approved_by: by,
  credential_id: id,
  expired: false,
  expires_at: "2026-10-10T12:00:00Z",
  host,
  issued_at: "2026-10-03T12:00:00Z",
  person: null,
  service,
  subject: null,
});

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

test("capture the page skeleton", () => {
  const view = render(<PageSkeleton />);
  writeFileSync(`${OUT}/page.html`, view.container.innerHTML);
  cleanup();
});

test("capture the list's skeleton rows", async () => {
  const answer = Promise.withResolvers<{ credentials: LauncherCredentialResp[] }>();
  const spy = spyOn(api, "getMachineLogins").mockReturnValue(answer.promise);
  try {
    await onFakeClock(async () => {
      const view = render(
        <QueryClientProvider client={client()}>
          <MachineLogins />
        </QueryClientProvider>
      );
      await tick(250);
      expect(view.container.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0);
      writeFileSync(`${OUT}/skeleton.html`, view.container.innerHTML);
      cleanup();
    });
  } finally {
    spy.mockRestore();
  }
});

test("capture the loaded list", async () => {
  const spy = spyOn(api, "getMachineLogins").mockResolvedValue({
    credentials: [
      login("cred-devbox", "devbox.example.com", "ada@example.com", null),
      login("cred-laptop", "laptop.example.com", "ada@example.com", null),
      login("cred-daemon", "cluster.example.com", "bob@example.com", "legion-daemon"),
    ],
  });
  try {
    const view = render(
      <QueryClientProvider client={client()}>
        <MachineLogins />
      </QueryClientProvider>
    );
    await screen.findByText("devbox.example.com");
    writeFileSync(`${OUT}/loaded.html`, view.container.innerHTML);
    cleanup();
  } finally {
    spy.mockRestore();
  }
});
