import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom";

import { KeepInboxGroup, useInboxNavigate } from "./keep-inbox-group";

afterEach(cleanup);

interface Write {
  /** A push, else a replace. */
  push?: boolean;
  /** A write of the new Inbox's own, else upstream's. */
  own?: boolean;
}

/** Writes `to` on a click, as `how` says, and shows the address. */
function Writer({ to, how }: { to: string; how: Write }) {
  const upstreams = useNavigate();
  const own = useInboxNavigate();
  const { pathname, search } = useLocation();
  const navigate = how.own ? own : upstreams;
  return (
    <>
      <button onClick={() => navigate(to, { replace: how.push !== true })} type="button">
        Write
      </button>
      <output>{`${pathname}${search}`}</output>
    </>
  );
}

/** The address after `to` is written from `from` under the provider. */
async function write(from: string, to: string, how: Write = {}): Promise<URL> {
  render(
    <MemoryRouter initialEntries={[from]}>
      <KeepInboxGroup>
        <Writer how={how} to={to} />
      </KeepInboxGroup>
    </MemoryRouter>
  );
  await userEvent.click(screen.getByRole("button", { name: "Write" }));
  return new URL(screen.getByRole("status").textContent ?? "", "https://dispatch.example");
}

describe("KeepInboxGroup", () => {
  test("a replace that moves only ?item= keeps ?group=priority", async () => {
    const { searchParams } = await write("/?group=priority&q=ledger", "/?q=ledger&item=ask-1");
    expect(searchParams.get("group")).toBe("priority");
    expect(searchParams.get("item")).toBe("ask-1");
    expect(searchParams.get("q")).toBe("ledger");
  });

  test("a replace that changes another key goes where it says", async () => {
    const { searchParams } = await write("/?group=priority&q=ledger", "/?q=shard");
    expect(searchParams.get("group")).toBeNull();
  });

  test("a group the write names stands", async () => {
    const { searchParams } = await write("/?group=priority", "/?group=urgency");
    expect(searchParams.get("group")).toBe("urgency");
  });

  test("a push that moves only ?item= keeps ?group=priority, as a row opens below 1024 px", async () => {
    const { searchParams } = await write("/?group=priority&q=ledger", "/?q=ledger&item=ask-1", {
      push: true,
    });
    expect(searchParams.get("group")).toBe("priority");
    expect(searchParams.get("item")).toBe("ask-1");
  });

  test("a push that changes another key goes where it says", async () => {
    const { searchParams } = await write("/?group=priority", "/?q=shard&item=ask-1", {
      push: true,
    });
    expect(searchParams.get("group")).toBeNull();
  });

  test("a push that names no row goes where it says, as the Inbox tab's link", async () => {
    const { searchParams } = await write("/?group=priority&item=ask-1", "/", { push: true });
    expect(searchParams.get("group")).toBeNull();
  });

  test("a replace that names no row keeps ?group=priority, as the way back from a row read in the list's place", async () => {
    const { searchParams } = await write("/?group=priority&item=ask-1", "/");
    expect(searchParams.get("group")).toBe("priority");
    expect(searchParams.get("item")).toBeNull();
  });

  test("upstream's write of the same ?item=, which changes only the entry's state, keeps ?group=priority", async () => {
    const { searchParams } = await write("/?group=priority&item=ask-1", "/?item=ask-1");
    expect(searchParams.get("group")).toBe("priority");
    expect(searchParams.get("item")).toBe("ask-1");
  });

  test("the new Inbox's own write goes where it says, as Display's Needs you", async () => {
    const { searchParams } = await write("/?group=priority&item=ask-1", "/?item=ask-1", {
      own: true,
    });
    expect(searchParams.get("group")).toBeNull();
    expect(searchParams.get("item")).toBe("ask-1");
  });

  test("from an address upstream writes in another form, a move of ?item= keeps ?group=priority", async () => {
    const { searchParams } = await write(
      "/?group=priority&sort=newest&assignee=Ada@Example.com",
      "/?item=ask-1&assignee=ada%40example.com"
    );
    expect(searchParams.get("group")).toBe("priority");
  });

  test("off ?group=priority the write is unchanged", async () => {
    const { searchParams } = await write("/", "/?item=ask-1");
    expect(searchParams.get("group")).toBeNull();
  });

  test("another page's address is unchanged", async () => {
    const { pathname, search } = await write("/?group=priority", "/agents");
    expect(`${pathname}${search}`).toBe("/agents");
  });
});
