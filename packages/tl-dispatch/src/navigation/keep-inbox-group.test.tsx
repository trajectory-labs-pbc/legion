import { afterEach, describe, expect, test } from "bun:test";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom";

import { KeepInboxGroup } from "./keep-inbox-group";

afterEach(cleanup);

/** Writes `to` on a click, as upstream's code writes the Inbox's address, and shows the address. */
function Writer({ to, replace }: { to: string; replace: boolean }) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  return (
    <>
      <button onClick={() => navigate(to, { replace })} type="button">
        Write
      </button>
      <output>{`${pathname}${search}`}</output>
    </>
  );
}

/** The address after `to` is written from `from` under the provider. */
async function write(from: string, to: string, replace = true): Promise<URL> {
  render(
    <MemoryRouter initialEntries={[from]}>
      <KeepInboxGroup>
        <Writer replace={replace} to={to} />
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

  test("a push goes where it says", async () => {
    const { searchParams } = await write("/?group=priority", "/?item=ask-1", false);
    expect(searchParams.get("group")).toBeNull();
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
