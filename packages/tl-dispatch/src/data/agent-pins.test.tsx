import { afterEach, describe, expect, test } from "bun:test";
import { legacyPinnedAgentsKey } from "@/upstream/data-hooks";

import { render } from "../../tests/react";
import { type PinWrite, usePinsMigration } from "./agent-pins";

function Probe({ login, write }: { login: string; write: PinWrite }) {
  usePinsMigration(login, write);
  return null;
}

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
  window.localStorage.clear();
});

const settleWrites = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("usePinsMigration", () => {
  test("SHL-13 writes each kept pin, in order, then forgets the browser's list", async () => {
    const key = legacyPinnedAgentsKey("reader");
    window.localStorage.setItem(key, JSON.stringify(["s1", "s2"]));
    const written: string[] = [];
    const write: PinWrite = async (sessionId) => {
      written.push(sessionId);
      return "written";
    };
    mounted.push(render(<Probe login="reader" write={write} />));
    await settleWrites();
    expect(written).toEqual(["s1", "s2"]);
    expect(window.localStorage.getItem(key)).toBeNull();
  });

  test("control: a refused write stops the move and keeps the list", async () => {
    const key = legacyPinnedAgentsKey("reader");
    window.localStorage.setItem(key, JSON.stringify(["s1", "s2"]));
    const written: string[] = [];
    const write: PinWrite = async (sessionId) => {
      written.push(sessionId);
      return "failed";
    };
    mounted.push(render(<Probe login="reader" write={write} />));
    await settleWrites();
    expect(written).toEqual(["s1"]);
    expect(window.localStorage.getItem(key)).toBe(JSON.stringify(["s1", "s2"]));
  });

  test("SHL-55 a failed write keeps only the pins not moved, and an agent the reader cannot see is passed over", async () => {
    const key = legacyPinnedAgentsKey("reader");
    window.localStorage.setItem(key, JSON.stringify(["gone", "s1", "s2"]));
    const write: PinWrite = async (sessionId) => {
      if (sessionId === "gone") return "agent unseen";
      return sessionId === "s1" ? "written" : "failed";
    };
    mounted.push(render(<Probe login="reader" write={write} />));
    await settleWrites();
    expect(window.localStorage.getItem(key)).toBe(JSON.stringify(["s2"]));
  });

  test("a new write function during the move starts no second move", async () => {
    window.localStorage.setItem(legacyPinnedAgentsKey("reader"), JSON.stringify(["s1", "s2"]));
    const written: string[] = [];
    const writer =
      (tag: string): PinWrite =>
      (sessionId) => {
        written.push(`${tag} ${sessionId}`);
        return new Promise<never>(() => {});
      };
    const view = render(<Probe login="reader" write={writer("a")} />);
    mounted.push(view);
    view.rerender(<Probe login="reader" write={writer("b")} />);
    await settleWrites();
    expect(written).toEqual(["a s1"]);
  });
});
