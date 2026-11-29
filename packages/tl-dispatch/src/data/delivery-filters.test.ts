import { describe, expect, test } from "bun:test";

import {
  deliveryFacetFields,
  deliveryFilterSearch,
  deliveryFilters,
  timelineFilterQuery,
  withFacet,
} from "./delivery-filters";

const none = deliveryFilters("");

const data = {
  components: {
    "core/billing": { parent: null, title: "Billing" },
    "core/invoices": { parent: "core/billing", title: "Invoices" },
    "core/pdf": { parent: "core/invoices", title: "PDF" },
  },
  facet_counts: {
    component: { "core/billing": 1, "core/pdf": 4, __no_component__: 2 },
    issue: { "ACME-7": 2, __no_issue__: 5 },
    parent_agent: { "group:g1": 3, "a session title": 6 },
    repo: { "acme/gadgets": 1, "acme/widgets": 3 },
    rework: { rework: 1, value: 3 },
    session: {},
  },
  issue_titles: { "ACME-7": "Fix the export" },
  session_groups: [
    {
      created_at: "2026-11-01T00:00:00Z",
      created_by: { id: "octocat", kind: "user" },
      updated_by: { id: "octocat", kind: "user" },
      id: "g1",
      name: "Crew",
      sessions: ["s1"],
      updated_at: "2026-11-01T00:00:00Z",
    },
  ],
};

const fieldOf = (key: string, filters = none) =>
  deliveryFacetFields(data, filters).find((field) => field.key === key);
const labels = (key: string, filters = none) =>
  fieldOf(key, filters)?.options.map((option) => [option.label, option.count]);

describe("the delivery timeline's filters", () => {
  test("DLV-15 the facets come in upstream's order, and one with no value and none picked is left out", () => {
    expect(deliveryFacetFields(data, none).map((field) => field.name)).toEqual([
      "Rework",
      "Deployed",
      "Repository",
      "Parent agent",
      "Dispatch issue",
      "Component",
    ]);
    // Rework and Deployed keep their order; every other facet is busiest first.
    expect(labels("rework")).toEqual([
      ["value", 3],
      ["rework", 1],
    ]);
    expect(labels("deployed")).toEqual([
      ["deployed", 0],
      ["waiting", 0],
      ["not tracked", 0],
    ]);
    expect(labels("repo")).toEqual([
      ["acme/widgets", 3],
      ["acme/gadgets", 1],
    ]);
  });

  test("DLV-15 a picked value the window no longer holds is listed first, so it can be unticked", () => {
    const filters = { ...none, session: ["gone"], repo: ["acme/gadgets"] };
    expect(labels("session", filters)).toEqual([["gone", 0]]);
    expect(labels("repo", filters)?.map(([label]) => label)).toEqual([
      "acme/gadgets",
      "acme/widgets",
    ]);
  });

  test("DLV-17 each value is in words: a placeholder by its cause, an issue with its title, a component with its sub-components, a group by its name", () => {
    expect(labels("issue")).toEqual([
      ["No issue", 5],
      ["ACME-7 — Fix the export", 2],
    ]);
    expect(labels("component")).toEqual([
      ["PDF", 4],
      ["No component", 2],
      ["Billing (includes 2 sub-components)", 1],
    ]);
    expect(labels("parentAgent")).toEqual([
      ["a session title", 6],
      ["Crew", 3],
    ]);
  });

  test("DLV-16 the address names each facet once for each value, and the timeline is read under the server's parameters", () => {
    const filters = deliveryFilters(
      "?repo=acme%2Fwidgets&repo=acme%2Fgadgets&parentAgent=group%3Ag1&rework=rework&rework=bogus&q=fix"
    );
    expect(filters.repo).toEqual(["acme/widgets", "acme/gadgets"]);
    // A Rework value the server does not know is dropped.
    expect(filters.rework).toEqual(["rework"]);
    expect(filters.search).toBe("fix");
    expect(timelineFilterQuery(filters, "fix")).toBe(
      "q=fix&repo=acme%2Fwidgets&repo=acme%2Fgadgets&parent_agent=group%3Ag1&rework=rework"
    );
    expect(deliveryFilterSearch(filters)).toMatchObject({
      parentAgent: ["group:g1"],
      q: "fix",
      repo: ["acme/widgets", "acme/gadgets"],
    });
    // A search of spaces writes no `q`.
    expect(deliveryFilterSearch({ ...none, search: "  " }).q).toBeUndefined();
    expect(withFacet(none, "deployed", ["waiting", "nope"]).deployed).toEqual(["waiting"]);
  });
});
