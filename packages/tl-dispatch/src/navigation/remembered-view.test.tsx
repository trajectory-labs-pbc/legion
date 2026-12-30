import { describe, expect, test } from "bun:test";

import type { InboxListAddress } from "@/data/inbox/list";
import { appTree } from "../../tests/app";
import { mount } from "../../tests/mount";
import { settle } from "../../tests/react";
import { signedInClient } from "../../tests/writes";
import { useAddress, useInboxAddress, useInboxFilter } from "./hooks";

/** The Inbox's address at `path` for the signed-in reader, and the filter that changes it. */
function openInbox(path: string) {
  const seen: { address?: InboxListAddress; search?: string } = {};
  let filter: (next: InboxListAddress) => void = () => {};
  function Probe() {
    seen.address = useInboxAddress();
    seen.search = useAddress().search;
    filter = useInboxFilter();
    return null;
  }
  mount(appTree(<Probe />, { path, client: signedInClient() }));
  const now = () => {
    if (seen.address === undefined) throw new Error("the Inbox's address was not read");
    return seen.address;
  };
  return {
    now,
    search: () => seen.search,
    change: (change: Partial<InboxListAddress>) => settle(() => filter({ ...now(), ...change })),
  };
}

describe("the remembered view", () => {
  test("INB-392 the plain Inbox address opens with the filters, sort and grouping the reader last chose", () => {
    const first = openInbox("/");
    first.change({ filters: { priority: ["P0"] } });
    first.change({ sort: "urgency", group: "priority" });
    expect(openInbox("/").now()).toMatchObject({
      filters: { priority: ["P0"] },
      sort: "urgency",
      group: "priority",
    });
  });

  test("INB-392 an address that says what it shows shows that, and is not remembered", () => {
    openInbox("/").change({ filters: { priority: ["P0"] } });
    const shared = openInbox("/?project=CORE");
    expect(shared.now().filters).toEqual({ project: ["CORE"] });
    shared.change({ sort: "urgency" });
    const plain = openInbox("/").now();
    expect(plain.filters).toEqual({ priority: ["P0"] });
    expect(plain.sort).toBe("urgency");
  });

  test("INB-392 taking a shared link's last filter off does not bring the remembered view back", () => {
    openInbox("/").change({ filters: { priority: ["P0"] } });
    const shared = openInbox("/?project=CORE");
    shared.change({ filters: {} });
    expect(shared.search()).toBe("?show=inbox");
    expect(shared.now().filters ?? {}).toEqual({});
  });

  test("INB-392 clearing the filters forgets them", () => {
    const inbox = openInbox("/");
    inbox.change({ filters: { priority: ["P0"] } });
    inbox.change({ filters: {} });
    expect(inbox.search()).toBe("");
    expect(openInbox("/").now().filters ?? {}).toEqual({});
  });
});
