import { afterEach, beforeEach, describe, expect, jest, test } from "bun:test";
import { act, screen } from "@testing-library/react";

import type { DeliveryFreshness } from "@/data/delivery";
import { renderApp } from "../../../tests/app";
import { SourceFreshness } from "./source-freshness";

const NOW = Date.parse("2026-11-02T12:00:00Z");
const ago = (seconds: number) => new Date(NOW - seconds * 1000).toISOString();

const current: DeliveryFreshness = {
  last_error: null,
  last_event_at: ago(30),
  last_reconcile_at: ago(12),
  unfetchable_count: 0,
};

/** Each source's text, in the line's order. */
const texts = () =>
  [...document.querySelectorAll("[data-source]")].map((row) => [
    row.getAttribute("data-source"),
    row.textContent,
  ]);
const row = (source: string) => document.querySelector(`[data-source="${source}"]`);
const status = () => screen.getByRole("status").textContent;

// The ages are read against a fixed clock, which only the test moves.
beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(NOW);
});
afterEach(() => {
  jest.useRealTimers();
});

describe("the sources' freshness line", () => {
  test("DLV-9 names each source with how long ago it was checked, and the ages move each second", () => {
    renderApp(<SourceFreshness freshness={current} readAtMs={NOW - 5000} />);
    expect(texts()).toEqual([
      ["prs", "PRs 12 s ago"],
      ["runs", "Deploy runs 12 s ago"],
      ["ci", "PR CI 12 s ago"],
      ["dispatch", "Dispatch 5 s ago"],
      ["agents", "Agents 5 s ago"],
      ["events", "Events 30 s ago"],
    ]);
    expect(document.querySelectorAll("[data-red]")).toHaveLength(0);
    expect(status()).toBe("Every source is current.");
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(row("prs")?.textContent).toBe("PRs 13 s ago");
    expect(row("events")?.textContent).toBe("Events 31 s ago");
    // The ages are no live region: the status line says the same as before.
    expect(status()).toBe("Every source is current.");
  });

  test("DLV-10 a source whose check failed is red, its error in the text and on hover, and the status line names it", () => {
    renderApp(
      <SourceFreshness
        freshness={{ ...current, last_error: "GitHub answered 502" }}
        readAtMs={NOW}
      />
    );
    const prs = row("prs");
    expect(prs?.hasAttribute("data-red")).toBe(true);
    expect(prs?.className).toContain("text-danger");
    expect(prs?.textContent).toEndWith(": GitHub answered 502");
    expect(prs?.getAttribute("title")).toContain("failed since: GitHub answered 502");
    expect(prs?.querySelector("[aria-hidden]")?.className).toContain("bg-danger");
    expect(row("dispatch")?.hasAttribute("data-red")).toBe(false);
    expect(status()).toStartWith("Not current: PRs: last checked");
  });

  test("DLV-10 a source with no check for three passes is red, though nothing failed", () => {
    renderApp(
      <SourceFreshness
        freshness={{
          ...current,
          last_reconcile_at: ago(16 * 60),
        }}
        readAtMs={NOW}
      />
    );
    expect(row("runs")?.hasAttribute("data-red")).toBe(true);
    expect(row("runs")?.getAttribute("title")).toContain("no check for over 15 min");
    expect(row("events")?.hasAttribute("data-red")).toBe(false);
  });

  test("DLV-12 the pull requests GitHub can no longer give are counted on a red row of their own", () => {
    renderApp(<SourceFreshness freshness={{ ...current, unfetchable_count: 2 }} readAtMs={NOW} />);
    const unfetchable = row("unfetchable");
    expect(unfetchable?.textContent).toBe("2 pull requests can no longer be fetched from GitHub");
    expect(unfetchable?.hasAttribute("data-red")).toBe(true);
    expect(row("prs")?.hasAttribute("data-red")).toBe(false);
  });
});
