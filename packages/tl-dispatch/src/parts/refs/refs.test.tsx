import { describe, expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { RouteProvider } from "@/navigation/route-tree";
import {
  buildDispatchReference,
  type DispatchReferenceRoute,
  referenceHref,
} from "@/upstream/routes";

import { mount } from "../../../tests/mount";
import { MemoryNavigationProvider } from "../../../tests/navigation";
import { IssueLink } from "./links";
import {
  ActorRef,
  AgentRef,
  AskRef,
  DocumentRef,
  IssueRef,
  PersonRef,
  PriorityRef,
  ProjectRef,
  PullRequestRef,
} from "./refs";

function draw(element: ReactNode) {
  const { container } = mount(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryNavigationProvider path="/">
        <RouteProvider pages={[]}>{element}</RouteProvider>
      </MemoryNavigationProvider>
    </QueryClientProvider>
  );
  const ref = container.querySelector<HTMLElement>("[data-ref]");
  if (ref === null) throw new Error("no ref");
  return ref;
}

/** The address upstream writes for a route, which every ref keeps. */
const upstreamHref = (route: DispatchReferenceRoute) => referenceHref(route);

describe("the refs of each kind", () => {
  test.each([
    ["issue", <IssueRef issueKey="ACME-12" key="issue" />, { kind: "issue", key: "ACME-12" }],
    [
      "ask",
      <AskRef askId="a1" issueKey="ACME-12" key="ask" />,
      { kind: "ask", key: "ACME-12", id: "a1" },
    ],
    [
      "document",
      <DocumentRef key="document" project="ACME" slug="notes-md" />,
      { kind: "document", project: "ACME", slug: "notes-md" },
    ],
  ] as const)("%s: upstream's address, and its hover card", (_kind, element, route) => {
    const ref = draw(element);
    expect(ref.tagName).toBe("A");
    expect(ref.getAttribute("href")).toBe(upstreamHref(route) ?? "");
    expect(ref.getAttribute("data-dispatch-ref")).toBe(buildDispatchReference(route));
  });

  test("an agent opens its live view at upstream's address, with no hover card", () => {
    const ref = draw(<AgentRef name="Planner" sessionId="s-1" />);
    expect(ref.getAttribute("href")).toBe(
      upstreamHref({ kind: "agent-session", session: "s-1" }) ?? ""
    );
    expect(ref.textContent).toBe("Planner");
    expect(ref.hasAttribute("data-dispatch-ref")).toBe(false);
  });

  test("a person, a project and a priority open their pages, with no hover card", () => {
    const person = draw(<PersonRef login="sam" />);
    expect(person.getAttribute("href")).toBe("/people/sam");
    expect(person.textContent).toBe("Ssam");
    const project = draw(<ProjectRef project="ACME" />);
    expect(project.getAttribute("href")).toBe("/projects/ACME");
    const priority = draw(<PriorityRef id="p-7" title="Faster builds" />);
    expect(priority.getAttribute("href")).toBe("/priorities/p-7");
    expect(priority.textContent).toBe("Faster builds");
    for (const ref of [person, project, priority]) {
      expect(ref.hasAttribute("data-dispatch-ref")).toBe(false);
    }
  });

  test("an actor who is a person is their person ref", () => {
    const person = draw(<ActorRef actor={{ kind: "user", id: "kim" }} />);
    expect(person.getAttribute("href")).toBe("/people/kim");
  });

  test("a pull request opens outside in a new tab, and a script address opens nothing", () => {
    const ref = draw(<PullRequestRef number={42} title="Fix it" url="https://example.com/pr/42" />);
    expect(ref.getAttribute("href")).toBe("https://example.com/pr/42");
    expect(ref.getAttribute("target")).toBe("_blank");
    expect(ref.getAttribute("rel")).toBe("noreferrer");
    expect(ref.textContent).toBe("#42Fix it");
    const hostile = draw(<PullRequestRef number={1} url="javascript:alert(1)" />);
    expect(hostile.tagName).toBe("SPAN");
    expect(hostile.hasAttribute("href")).toBe(false);
  });
});

describe("the two shapes", () => {
  test("inline is the key, muted in tabular figures, then the title", () => {
    const ref = draw(<IssueRef issueKey="ACME-12" title="Ship it" />);
    expect(ref.textContent).toBe("ACME-12Ship it");
    const key = ref.firstElementChild;
    expect(key?.className).toContain("text-muted-foreground");
    expect(key?.className).toContain("tabular-nums");
    expect(ref.className).not.toContain("rounded-md");
  });

  test("chip is a 24 px rounded-md chip with px-1.5, hover bg-secondary, no border or shadow", () => {
    const ref = draw(<IssueRef issueKey="ACME-12" variant="chip" />);
    for (const word of ["h-6", "rounded-md", "px-1.5", "hover:bg-secondary"]) {
      expect(ref.className.split(" ")).toContain(word);
    }
    expect(ref.className).not.toMatch(/\b(border|shadow)\b/);
  });

  test("a link sits above a row's click area", () => {
    expect(draw(<IssueRef issueKey="ACME-12" />).className.split(" ")).toContain("relative");
  });

  test("plain draws words with no link and no hover card, for a row's title", () => {
    const ref = draw(<IssueRef issueKey="ACME-12" plain />);
    expect(ref.tagName).toBe("SPAN");
    expect(ref.hasAttribute("data-dispatch-ref")).toBe(false);
    expect(ref.closest("a")).toBeNull();
  });

  test("a row's link is the record's link", () => {
    const { container } = mount(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryNavigationProvider path="/">
          <RouteProvider pages={[]}>
            <IssueLink issueKey="ACME-12">Row</IssueLink>
          </RouteProvider>
        </MemoryNavigationProvider>
      </QueryClientProvider>
    );
    expect(container.querySelector("a")?.getAttribute("href")).toBe("/issues/ACME-12");
  });
});
